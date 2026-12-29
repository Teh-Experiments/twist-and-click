<?php

namespace App\Support\Schedule;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Term;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection;

/**
 * What a weekly class was in a term that is over: one that moves to Thursdays
 * was still on Wednesdays last year, and one that is Intermediate now was
 * Beginners then. Read from the last date it had there.
 */
class PastTimes
{
    /** @var array<int, Collection<int, ClassSession>> the last date of each class, by term and class */
    private array $last = [];

    private ?object $request = null;

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /** The class as it was in a term that is over; in any other, as it is. */
    public function of(DanceClass $class, Term $term): DanceClass
    {
        if (! $term->ends_on->lessThan($this->scheduler->today())) {
            return $class;
        }
        $session = $this->lastDates($term)->get($class->id);
        if ($session === null) {
            return $class;
        }
        $was = clone $session->asHeld($class);
        $was->forceFill([
            'weekday' => $session->date->isoWeekday(),
            'starts_at' => $session->starts_at->setTimezone($this->scheduler->timezone())->format('H:i'),
            'duration_minutes' => (int) $session->starts_at->diffInMinutes($session->ends_at),
        ]);
        if ($session->room !== null) {
            $was->forceFill(['room_id' => $session->room_id])->setRelation('room', $session->room);
        }

        return $was;
    }

    /** @return Collection<int, ClassSession> by class id; read once per request and term, for lists */
    private function lastDates(Term $term): Collection
    {
        if ($this->request !== request()) {
            [$this->request, $this->last] = [request(), []];
        }

        return $this->last[$term->id] ??= $this->read($term);
    }

    /**
     * Only the last date of each class comes from the database, not the
     * whole term: a student's history can show many terms.
     *
     * @return Collection<int, ClassSession>
     */
    private function read(Term $term): Collection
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
