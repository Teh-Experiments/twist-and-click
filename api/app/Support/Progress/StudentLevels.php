<?php

namespace App\Support\Progress;

use App\Enums\DanceRole;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Level;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * "My levels": where a student stands in each dance style, role by role,
 * since someone can lead in an advanced class and follow in a beginners'
 * one. A role's level is the highest of the classes they are in today in
 * that role; for a style or a role they are not dancing now, the highest
 * they reached. Each role also keeps the levels it went through, in order.
 *
 * It reads their enrolments, not their attendance: being in the class is
 * what gives the level. Open spots covered in another level do not count.
 * A class that changed level or style while they were in it counts as what it
 * was until then, and as what it is from its next date.
 */
class StudentLevels
{
    /** Leaders first, then followers; styles without roles have a single line. */
    private const ROLES = [DanceRole::Leader, DanceRole::Follower];

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /**
     * @param  Collection<int, Enrolment>|null  $enrolments  theirs, with class, style, level and term
     * @return list<array<string, mixed>>
     */
    public function for(User $student, ?Collection $enrolments = null): array
    {
        $enrolments ??= Enrolment::query()->with(['danceClass.discipline', 'danceClass.level', 'term'])->where('user_id', $student->id)->get();
        $today = $this->scheduler->today()->toDateString();
        $now = $this->scheduler->currentEnrolments()?->where('user_id', $student->id)->pluck('id')->flip() ?? collect();
        // What has started by today, plus the classes of a term about to start.
        $started = $enrolments->filter(fn (Enrolment $e) => $now->has($e->id) || $this->from($e) <= $today)->toBase();
        $changed = $this->datesOfChanged($started);
        $lines = $started->flatMap(fn (Enrolment $e) => $this->lines($e, $changed->get($e->dance_class_id.'-'.$e->term_id, collect()), $now->has($e->id), $today));
        $ladders = Level::query()->whereIn('discipline_id', $lines->map(fn (LevelLine $l) => $l->discipline->id)->unique())
            ->orderBy('position')->orderBy('id')->get()->groupBy('discipline_id');

        return $lines->groupBy(fn (LevelLine $l) => $l->discipline->id)
            ->map(fn (Collection $mine, int $id) => $this->style($mine, collect($ladders->get($id))->values()))
            // The styles they dance now first; among them, the one they have danced longest.
            ->sortBy([['active', 'desc'], ['since', 'asc']])
            ->map(fn (array $style) => collect($style)->except('since')->all())
            ->values()->all();
    }

    /**
     * The dates of the classes that have changed level since one of them was
     * held, by class and term; nothing for the rest, which are nearly all.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     * @return Collection<string, Collection<int, ClassSession>>
     */
    private function datesOfChanged(Collection $enrolments): Collection
    {
        $dates = fn () => ClassSession::query()->whereIn('dance_class_id', $enrolments->pluck('dance_class_id')->unique())
            ->whereIn('term_id', $enrolments->pluck('term_id')->unique());
        $changed = $enrolments->isEmpty() ? collect() : $dates()->whereNotNull('kept_level_id')->distinct()->pluck('dance_class_id');

        return $changed->isEmpty() ? collect() : $dates()->whereIn('dance_class_id', $changed)->orderBy('date')->get()->toBase()
            ->groupBy(fn (ClassSession $s) => $s->dance_class_id.'-'.$s->term_id);
    }

    /**
     * What one enrolment counts for: a line per role, and per level the class had meanwhile.
     *
     * @param  Collection<int, ClassSession>  $dates  the class's in that term, when it has changed level
     * @return list<LevelLine>
     */
    private function lines(Enrolment $enrolment, Collection $dates, bool $current, string $today): array
    {
        $now = $enrolment->danceClass;
        $spans = [['class' => $now, 'since' => $this->from($enrolment)]];
        $before = null;
        foreach ($dates->filter(fn (ClassSession $s) => $enrolment->includes($s)) as $date) {
            $was = $date->asHeld($now);
            if ($before === null) {
                $spans[0]['class'] = $was;
            } elseif (! end($spans)['class']->level->is($was->level)) {
                $spans[] = ['class' => $was, 'since' => $before->addDay()->toDateString()];
            }
            $before = $date->date;
        }
        // Changed after its last date of a term that goes on: they are in it, at the level it has now.
        if ($current && $enrolment->lastDay()->toDateString() >= $today && $before !== null && ! end($spans)['class']->level->is($now->level)) {
            $spans[] = ['class' => $now, 'since' => $before->addDay()->toDateString()];
        }
        // Without the ones still to come.
        $spans = array_values(array_filter($spans, fn (array $s, int $i) => $i === 0 || $s['since'] <= $today, ARRAY_FILTER_USE_BOTH));
        $until = min($enrolment->ends_on?->toDateString() ?? $enrolment->term->ends_on->toDateString(), $today);
        $lines = [];
        foreach ($spans as $i => $span) {
            $next = $spans[$i + 1]['since'] ?? null;
            foreach ($this->roles($enrolment) as $role) {
                $lines[] = new LevelLine(
                    $role,
                    $span['class']->discipline,
                    $span['class']->level,
                    $span['since'],
                    $next === null ? $until : CarbonImmutable::parse($next)->subDay()->toDateString(),
                    $current && $next === null,
                );
            }
        }

        return $lines;
    }

    /**
     * One style: its ladder and where each of their roles stands on it.
     *
     * @param  Collection<int, LevelLine>  $lines
     * @param  Collection<int, Level>  $ladder  the style's levels, the easiest first
     * @return array<string, mixed>
     */
    private function style(Collection $lines, Collection $ladder): array
    {
        $order = $ladder->pluck('id')->flip();
        $roles = $lines->groupBy(fn (LevelLine $l) => (string) $l->role)
            ->map(fn (Collection $mine, string $role) => $this->role($role === '' ? null : $role, $mine, $order))
            ->sortBy(fn (array $r) => array_search($r['role'], ['leader', 'follower', null], true))->values();
        $discipline = $lines->firstOrFail()->discipline;

        return [
            'discipline' => ['id' => $discipline->id, 'name' => $discipline->name, 'colour' => $discipline->colour],
            'ladder' => $ladder->map(fn (Level $l) => ['id' => $l->id, 'name' => $l->name])->all(),
            'active' => $roles->contains(fn (array $r) => $r['active']),
            'since' => $lines->min(fn (LevelLine $l) => $l->since),
            'roles' => $roles->all(),
        ];
    }

    /**
     * One role in a style: its level today (or the highest reached, when they
     * no longer dance it) and the levels it went through.
     *
     * @param  Collection<int, LevelLine>  $lines
     * @param  Collection<int, int>  $order  each level's place on the ladder, from 0
     * @return array{role: string|null, active: bool, level: array{id: int, name: string}, step: int, since: string, steps: list<array<string, mixed>>}
     */
    private function role(?string $role, Collection $lines, Collection $order): array
    {
        $steps = $lines->groupBy(fn (LevelLine $l) => $l->level->id)->map(function (Collection $at) use ($order) {
            $current = $at->contains(fn (LevelLine $l) => $l->current);
            $level = $at->firstOrFail()->level;

            return [
                'level' => ['id' => $level->id, 'name' => $level->name],
                'step' => $order->get($level->id, 0) + 1,
                'since' => $at->min(fn (LevelLine $l) => $l->since),
                'until' => $current ? null : $at->max(fn (LevelLine $l) => $l->until),
                'current' => $current,
            ];
        });
        $active = $steps->contains(fn (array $s) => $s['current']);
        $top = $steps->filter(fn (array $s) => ! $active || $s['current'])->sortByDesc(fn (array $s) => $s['step'])->firstOrFail();

        return [
            'role' => $role,
            'active' => $active,
            'level' => $top['level'],
            'step' => $top['step'],
            'since' => $top['since'],
            // Levels started on the same day read from the easiest up.
            'steps' => $steps->sortBy([['since', 'asc'], ['step', 'asc']])->values()->all(),
        ];
    }

    /** The first day an enrolment covers. */
    private function from(Enrolment $enrolment): string
    {
        return ($enrolment->starts_on ?? $enrolment->term->starts_on)->toDateString();
    }

    /**
     * The roles an enrolment counts for: both of them for who dances either.
     *
     * @return list<string|null>
     */
    private function roles(Enrolment $enrolment): array
    {
        return match ($enrolment->role) {
            DanceRole::Both => array_map(fn (DanceRole $r) => $r->value, self::ROLES),
            null => [null],
            default => [$enrolment->role->value],
        };
    }
}
