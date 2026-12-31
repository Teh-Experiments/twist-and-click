<?php

namespace App\Support\Waitlist;

use App\Models\DanceClass;
use App\Models\Term;
use App\Models\WaitlistEntry;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\TermTimes;
use Illuminate\Support\Collection;

/** The waiting lists as managers see them: one class's, how many wait for each, and where a place is free. */
class WaitlistOverview
{
    public function __construct(private readonly Places $places, private readonly SchoolClock $clock, private readonly TermTimes $times) {}

    /**
     * One class's list, whoever came first at the top, and its places in each term still to enrol in.
     *
     * @return array{entries: Collection<int, WaitlistEntry>, terms: list<TermPlaces>}
     */
    public function of(DanceClass $class): array
    {
        return [
            'entries' => WaitlistEntry::query()->waiting()->where('dance_class_id', $class->id)->with('user')->get()->toBase(),
            'terms' => $this->places->of(collect([$class->loadMissing(['room', 'discipline'])]))[$class->id],
        ];
    }

    /** @return array<int, int> how many wait, by class; nobody waits for a term that is over */
    public function counts(Term $term): array
    {
        if ($term->ends_on->lessThan($this->clock->today())) {
            return [];
        }

        return WaitlistEntry::query()->waiting()->get(['id', 'dance_class_id', 'created_at'])->countBy('dance_class_id')->all();
    }

    /**
     * The classes with a place for someone who waits, in the first term that
     * has one for their role, by the weekday and time it has there. Whoever was put on the list
     * while their role had places left waits for one that suits it.
     *
     * @return list<array{class_id: int, class: string, weekday: int, starts_at: string, term: array{id: int, name: string}, free: int, waiting: int}>
     */
    public function withPlaces(): array
    {
        $entries = WaitlistEntry::query()->waiting()->get()->groupBy('dance_class_id');
        if ($entries->isEmpty()) {
            return [];
        }
        $classes = DanceClass::query()->with(['discipline', 'level', 'room', 'scheduleChange.room'])->whereIn('id', $entries->keys())
            ->orderBy('id')->get();
        $places = $this->places->of($classes);

        $rows = [];
        foreach ($classes as $class) {
            foreach ($places[$class->id] as $term) {
                $waiting = $entries[$class->id]->filter(fn (WaitlistEntry $e) => ! $term->has($e->user_id)
                    && $term->freeFor($e->role) && ($e->when_full || $term->suits($e->role)));
                if ($waiting->isNotEmpty()) {
                    [$weekday, $startsAt] = $this->times->slot($class, $term->term);
                    $rows[] = [
                        'class_id' => $class->id,
                        'class' => $class->title(),
                        'weekday' => $weekday,
                        'starts_at' => $startsAt,
                        'term' => ['id' => $term->term->id, 'name' => $term->term->name],
                        // Those that someone who waits could take.
                        'free' => min($term->free(), $waiting->unique('role')->sum(fn (WaitlistEntry $e) => $term->freeFor($e->role))),
                        'waiting' => $waiting->count(),
                    ];
                    break;
                }
            }
        }

        usort($rows, fn (array $a, array $b) => [$a['weekday'], $a['starts_at']] <=> [$b['weekday'], $b['starts_at']]);

        return $rows;
    }
}
