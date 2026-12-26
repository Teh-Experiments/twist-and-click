<?php

namespace App\Support\Schedule;

use App\Models\DanceClass;
use App\Models\Enrolment;
use Illuminate\Support\Collection;

/**
 * Who would have two classes at the same hour once a weekly class is saved:
 * its students and its teachers. The school may want it that way (two
 * teachers who swap halfway), so it is told, not refused.
 *
 * @phpstan-type Clash array{class: DanceClass, time: string, id: int, name: string}
 */
class PeopleClashes
{
    /** Names listed for each class; a long list says how many more there are. */
    private const LISTED = 8;

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /**
     * How many people, and what to tell the manager about them. Only those
     * the change brings: who has two classes at once already is known.
     *
     * @param  DanceClass  $class  prepared, not saved yet
     * @param  list<int>|null  $teacherIds  the teachers it will have, or null when they stay
     * @return array{people: int, message: string}
     */
    public function of(DanceClass $class, ?array $teacherIds = null): array
    {
        if (! $class->active) {
            return ['people' => 0, 'message' => ''];
        }
        $was = $class->exists ? DanceClass::query()->with('scheduleChange')->find($class->id) : null;
        $was = $was?->active ? $was : null;
        $clashes = $this->students($class, $was)->concat($this->teachers($class, $was, $teacherIds));

        $lines = $clashes->groupBy(fn (array $c) => $c['class']->id)->map(function (Collection $there) {
            $names = $there->pluck('name', 'id')->sort()->values();
            $more = $names->count() - self::LISTED;

            return __('school.class_people_busy_in', [
                'class' => $there->first()['class']->title(),
                'time' => $there->first()['time'],
                'names' => $names->take(self::LISTED)->join(', ').($more > 0 ? ' '.__('school.class_people_more', ['n' => $more]) : ''),
            ]);
        });

        return [
            'people' => $clashes->pluck('id')->unique()->count(),
            'message' => $lines->prepend(__('school.class_people_busy'))->join("\n"),
        ];
    }

    /** @return Collection<int, Clash> */
    private function students(DanceClass $class, ?DanceClass $was): Collection
    {
        $today = $this->scheduler->today();
        $current = fn () => Enrolment::query()->whereHas('term', fn ($q) => $q->where('ends_on', '>=', $today->toDateString()));
        $mine = $current()->with(['term', 'user'])->where('dance_class_id', $class->id ?? 0)->get();
        $others = $current()->with(['term', 'danceClass.discipline', 'danceClass.level', 'danceClass.scheduleChange'])
            ->whereIn('user_id', $mine->pluck('user_id')->unique())->where('dance_class_id', '!=', $class->id)
            ->whereHas('danceClass', fn ($q) => $q->where('active', true))
            ->get()->groupBy(fn (Enrolment $e) => $e->user_id.'-'.$e->term_id);

        $clashes = [];
        foreach ($mine as $e) {
            foreach ($others->get($e->user_id.'-'.$e->term_id, []) as $other) {
                $there = $other->danceClass;
                $from = $e->firstDay()->max($other->firstDay())->max($today)->toDateString();
                $to = $e->lastDay()->min($other->lastDay())->toDateString();
                if ($there !== null && $time = $this->newClash($class, $was, $there, $from, $to)) {
                    $clashes[] = ['class' => $there, 'time' => $time, 'id' => $e->user_id, 'name' => $e->user->name];
                }
            }
        }

        return collect($clashes);
    }

    /**
     * @param  list<int>|null  $ids
     * @return Collection<int, Clash>
     */
    private function teachers(DanceClass $class, ?DanceClass $was, ?array $ids): Collection
    {
        $before = $was === null ? [] : $was->teachers->modelKeys();
        $ids ??= $class->exists ? $class->teachers->modelKeys() : [];
        $others = DanceClass::query()->with(['discipline', 'level', 'scheduleChange', 'teachers'])
            ->where('active', true)->whereKeyNot($class->id ?? 0)
            ->whereHas('teachers', fn ($q) => $q->whereIn('users.id', $ids))->get();

        $clashes = [];
        foreach ($others as $other) {
            foreach ($other->teachers->whereIn('id', $ids) as $teacher) {
                $theirs = in_array($teacher->id, $before, true) ? $was : null;
                if ($time = $this->newClash($class, $theirs, $other, $this->scheduler->today()->toDateString(), null)) {
                    $clashes[] = ['class' => $other, 'time' => $time, 'id' => $teacher->id, 'name' => $teacher->name];
                }
            }
        }

        return collect($clashes);
    }

    /** When the other class is on during this one, unless it already was before the change; $to null for ever. */
    private function newClash(DanceClass $class, ?DanceClass $was, DanceClass $other, string $from, ?string $to): ?string
    {
        $time = ClassTimes::clash($class, $other, sameRoom: false, from: $from, to: $to);

        return $time !== null && $was !== null && ClassTimes::clash($was, $other, sameRoom: false, from: $from, to: $to) !== null ? null : $time;
    }
}
