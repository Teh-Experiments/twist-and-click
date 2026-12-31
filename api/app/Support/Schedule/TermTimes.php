<?php

namespace App\Support\Schedule;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Term;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection;

/**
 * What a weekly class is in each term. In one that is over, as it was: one that
 * moves to Thursdays was still on Wednesdays last year, and one that is
 * Intermediate now was Beginners then. Read from the last date it had there.
 * In one to come, with the change of day, time or room it will have by then.
 */
class TermTimes
{
    /** @var array<int, Collection<int, ClassSession>> the last date of each class, by term and class: read once in each request (it is scoped), for lists */
    private array $last = [];

    public function __construct(private readonly SchoolClock $clock) {}

    /** The class as it was, or will be, in that term; in the one that runs, as it is. */
    public function of(DanceClass $class, Term $term): DanceClass
    {
        if ($term->starts_on->greaterThan($this->clock->today())) {
            return $this->byThen($class, $term);
        }
        if (! $term->ends_on->lessThan($this->clock->today())) {
            return $class;
        }
        $session = ($this->last[$term->id] ??= $this->lastDates($term))->get($class->id);
        if ($session === null) {
            return $class;
        }
        $was = clone $session->asHeld($class);
        $was->forceFill([
            'weekday' => $session->date->isoWeekday(),
            'starts_at' => $this->clock->hour($session->starts_at),
            'duration_minutes' => (int) $session->starts_at->diffInMinutes($session->ends_at),
        ]);
        if ($session->room !== null) {
            $was->forceFill(['room_id' => $session->room_id])->setRelation('room', $session->room);
        }

        return $was;
    }

    /**
     * Where the class goes in that term's week, to sort by.
     *
     * @return array{int, string}
     */
    public function slot(DanceClass $class, Term $term): array
    {
        $then = $this->of($class, $term);

        return [$then->weekday, $then->starts_at];
    }

    /** The class with the change it will have had when the term starts. */
    private function byThen(DanceClass $class, Term $term): DanceClass
    {
        $times = $class->timesOn($term->starts_on);
        if ($times === $class) {
            return $class;
        }

        return (clone $class)->forceFill([
            'weekday' => $times->weekday,
            'starts_at' => $times->starts_at,
            'duration_minutes' => $times->duration_minutes,
            'room_id' => $times->room_id,
        ])->setRelation('room', $times->room);
    }

    /**
     * Only the last date of each class comes from the database, not the
     * whole term: a student's history can show many terms.
     *
     * @return Collection<int, ClassSession>
     */
    private function lastDates(Term $term): Collection
    {
        // One moved on its own says nothing about the other weeks.
        $weekly = fn (Builder $q) => $q->where('term_id', $term->id)
            ->whereNull('own_starts_at')->whereNull('own_duration_minutes')->whereNull('own_room_id');
        $last = ClassSession::query()->tap($weekly)->groupBy('dance_class_id')
            ->selectRaw('dance_class_id as class_id, max(date) as last_date');

        return ClassSession::query()->tap($weekly)
            ->joinSub($last, 'last', fn (JoinClause $join) => $join->on('last.class_id', '=', 'class_sessions.dance_class_id')
                ->on('last.last_date', '=', 'class_sessions.date'))
            ->select('class_sessions.*')->get()->toBase()->keyBy('dance_class_id');
    }
}
