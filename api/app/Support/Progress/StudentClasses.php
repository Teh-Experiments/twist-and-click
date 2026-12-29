<?php

namespace App\Support\Progress;

use App\Enums\SessionStatus;
use App\Http\Resources\ClassSummary;
use App\Http\Resources\EnrolmentResource;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Attendance\StudentSessions;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Collection;

/**
 * A student's "My classes": each weekly class they are in, or were, with
 * every date and how they are doing there. What was danced and missed comes
 * from StudentHistory, so it agrees with their progress page.
 */
class StudentClasses
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly StudentSessions $sessions,
        private readonly Couples $couples,
        private readonly Absences $absences,
        private readonly ClassDates $dates,
    ) {}

    /**
     * The classes they are in now or in a term to come, each with its next
     * date and all its dates at a glance, and those they no longer take.
     *
     * @return array<string, mixed>
     */
    public function overview(User $student): array
    {
        $history = StudentHistory::of($student);
        $outcomes = $this->dates->outcomes($history);
        $current = $this->current($history->enrolments);
        $dates = $this->dates->all($history->enrolments->filter(fn (Enrolment $e) => $current->has(ClassDates::key($e))));
        $next = $current->map(fn (Enrolment $e, string $key) => $this->dates->next($dates->get($key, collect())))->filter();
        $presented = collect($this->sessions->present($student, $next->values(), $history->enrolments))->keyBy('id');
        $away = $this->dates->away($student, $dates->flatten(1));

        return [
            'current' => $current->map(function (Enrolment $e, string $key) use ($history, $outcomes, $dates, $next, $presented, $away) {
                $sessions = $dates->get($key, collect());

                return [
                    'enrolment' => (new EnrolmentResource($e))->resolve(request()),
                    'change' => ClassSummary::change($e->danceClass),
                    'next' => $next->has($key) ? $presented->get($next->get($key)->id) : null,
                    'stats' => $this->stats($this->entries($history, $e->dance_class_id, $e->term_id), $sessions, $away),
                    'dates' => $sessions->map(fn (ClassSession $s) => [
                        'id' => $s->id,
                        'date' => $s->date->toDateString(),
                        'state' => $this->dates->state($s, $outcomes, $away),
                    ])->values(),
                ];
            })->values(),
            'past' => $this->past($history, $current),
            ...$this->rules($student, $next->values()),
        ];
    }

    /**
     * One class in one term (the one running or next, unless another is
     * asked for), date by date, and every term they took it. Null when they
     * were never in it, or not in that term.
     *
     * @return array<string, mixed>|null
     */
    public function detail(User $student, DanceClass $class, ?int $termId = null): ?array
    {
        $history = StudentHistory::of($student);
        $mine = $history->enrolments->where('dance_class_id', $class->id);
        $terms = $mine->pluck('term')->unique('id')->sortByDesc(fn (Term $t) => $t->starts_on->toDateString())->values();
        $term = $termId === null ? $this->nearest($terms) : $terms->firstWhere('id', $termId);
        if ($term === null) {
            return null;
        }

        $spans = $mine->where('term_id', $term->id)->values();
        $dates = $this->dates->all($mine);
        $enrolment = $this->pick($spans);
        $this->couples->attach(collect([$enrolment]));
        $sessions = $dates->get(ClassDates::key($enrolment), collect());
        $outcomes = $this->dates->outcomes($history);
        $all = $this->entries($history, $class->id);
        $danced = $all->filter(fn (HistoryEntry $e) => $e->danced());

        return [
            'enrolment' => (new EnrolmentResource($enrolment))->resolve(request()),
            'change' => ClassSummary::change($enrolment->danceClass),
            'stats' => $this->stats($all->filter(fn (HistoryEntry $e) => $e->session->term_id === $term->id), $sessions, $this->dates->away($student, $sessions)),
            'sessions' => collect($this->sessions->present($student, $sessions, $spans))
                ->map(fn (array $s) => $s + ['outcome' => $outcomes->get($s['id'])]),
            // Every term they took this class, the latest first.
            'terms' => $terms->map(fn (Term $t) => ['id' => $t->id, 'name' => $t->name, 'begun' => $this->begun($t, $dates->get($class->id.'-'.$t->id, collect()))]
                + $this->tally($all->filter(fn (HistoryEntry $e) => $e->session->term_id === $t->id))),
            'all_time' => ['since' => $danced->first()?->date] + $this->tally($all),
            ...$this->rules($student, $sessions),
        ];
    }

    /**
     * Their enrolment in each class and term that has not ended, the soonest
     * first: the one that counts today, or the next to start.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     * @return Collection<string, Enrolment>
     */
    private function current(Collection $enrolments): Collection
    {
        $today = $this->scheduler->today()->toDateString();

        $open = $enrolments->filter(fn (Enrolment $e) => $e->lastDay()->toDateString() >= $today)
            ->groupBy(fn (Enrolment $e) => ClassDates::key($e))
            ->map(fn (Collection $spans) => $this->pick($spans))
            ->sortBy(fn (Enrolment $e) => [$e->term->starts_on->toDateString(), $e->danceClass->weekday, $e->danceClass->starts_at]);
        $this->couples->attach($open->values());

        return $open;
    }

    /**
     * Of someone's stays in a class in one term (a change of role makes a
     * second one): the one today, else the next, else the last.
     *
     * @param  Collection<int, Enrolment>  $spans
     */
    private function pick(Collection $spans): Enrolment
    {
        $day = $this->scheduler->referenceDay($spans->first()->term)->toDateString();
        $sorted = $spans->sortBy(fn (Enrolment $e) => $e->firstDay()->toDateString());

        return $sorted->first(fn (Enrolment $e) => $e->lastDay()->toDateString() >= $day) ?? $sorted->last();
    }

    /**
     * The term running today, else the next, else the last they took.
     *
     * @param  Collection<int, Term>  $terms  The latest first.
     */
    private function nearest(Collection $terms): ?Term
    {
        $today = $this->scheduler->today()->toDateString();

        return $terms->last(fn (Term $t) => $t->ends_on->toDateString() >= $today) ?? $terms->first();
    }

    /**
     * Have their classes of a term begun? True too once the term is over,
     * though all its dates were cancelled.
     *
     * @param  Collection<int, ClassSession>  $sessions
     */
    private function begun(Term $term, Collection $sessions): bool
    {
        return $term->ends_on->toDateString() < $this->scheduler->today()->toDateString()
            || $sessions->contains(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled && $this->absences->hasStarted($s));
    }

    /**
     * @return Collection<int, HistoryEntry>
     */
    private function entries(StudentHistory $history, int $classId, ?int $termId = null): Collection
    {
        return $history->classes()->filter(fn (HistoryEntry $e) => $e->session->dance_class_id === $classId
            && ($termId === null || $e->session->term_id === $termId))->values();
    }

    /**
     * @param  Collection<int, HistoryEntry>  $entries
     * @return array{held: int, danced: int, attendance: float|null, minutes: int}
     */
    private function tally(Collection $entries): array
    {
        $danced = $entries->filter(fn (HistoryEntry $e) => $e->danced());

        return [
            'held' => $entries->count(),
            'danced' => $danced->count(),
            'attendance' => $entries->count() ? round($danced->count() / $entries->count(), 4) : null,
            'minutes' => (int) $danced->sum(fn (HistoryEntry $e) => $e->minutes()),
        ];
    }

    /**
     * @param  Collection<int, HistoryEntry>  $entries  Of one class in one term.
     * @param  Collection<int, ClassSession>  $sessions  All its dates.
     * @param  Collection<int, bool>  $away  The dates they are not expected at, by session id.
     * @return array<string, int|float|null>
     */
    private function stats(Collection $entries, Collection $sessions, Collection $away): array
    {
        return $this->tally($entries) + [
            // Missed with notice in time, and the rest: late or without a word.
            'notices' => $entries->filter(fn (HistoryEntry $e) => $e->outcome === HistoryEntry::NOTICE)->count(),
            'late' => $entries->filter(fn (HistoryEntry $e) => in_array($e->outcome, [HistoryEntry::LATE, HistoryEntry::NO_SHOW], true))->count(),
            // Those they will be at, as the squares of the dates show them.
            'left' => $sessions->filter(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled
                && ! $this->absences->hasStarted($s) && ! $away->get($s->id, false))->count(),
        ];
    }

    /**
     * What they took before, term by term with the latest first: a class
     * they still take is there too, with its earlier terms.
     *
     * @param  Collection<string, Enrolment>  $current
     * @return Collection<int, array{class: ClassSummary, term: array{id: int, name: string}, from: string, until: string, held: int, danced: int, attendance: float|null, minutes: int}>
     */
    private function past(StudentHistory $history, Collection $current): Collection
    {
        return $history->enrolments->reject(fn (Enrolment $e) => $current->has(ClassDates::key($e)))
            ->sortByDesc(fn (Enrolment $e) => $e->term->starts_on->toDateString().$e->lastDay()->toDateString())
            ->groupBy(fn (Enrolment $e) => ClassDates::key($e))
            ->map(function (Collection $spans) use ($history) {
                $e = $spans->first();

                return [
                    'class' => ClassSummary::in($e->danceClass, $e->term),
                    'term' => ['id' => $e->term->id, 'name' => $e->term->name],
                    'from' => (string) $spans->min(fn (Enrolment $e) => $e->firstDay()->toDateString()),
                    'until' => (string) $spans->max(fn (Enrolment $e) => $e->lastDay()->toDateString()),
                ] + $this->tally($this->entries($history, $e->dance_class_id, $e->term_id));
            })
            ->values();
    }

    /**
     * The school's rules for absences, to word the deadlines.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return array<string, mixed>
     */
    private function rules(User $student, Collection $sessions): array
    {
        return [
            'absence_limit' => $this->sessions->limit($student, $sessions),
            'timezone' => $this->scheduler->timezone(),
        ];
    }
}
