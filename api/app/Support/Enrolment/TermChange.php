<?php

namespace App\Support\Enrolment;

use App\Http\Resources\ClassSummary;
use App\Models\Enrolment;
use App\Models\RenewalAnswer;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * The guide from one term to the next: who of the term that ends goes on, as
 * managers mark it, and enrolling all of them in one go. Someone already in
 * the new term counts as going on, whatever is marked; a place given from a
 * waiting list there counts only once they are in all their classes there, or
 * they would lose the others.
 *
 * @phpstan-import-type Skipped from Renewals
 *
 * @phpstan-type RenewalClass array{class: ClassSummary, role: string|null, runs: bool, enrolled: bool, added_later: bool}
 * @phpstan-type Renewing array{id: int, name: string, going_on: bool|null, enrolled: bool, reminded_at: string|null, classes: list<RenewalClass>}
 */
class TermChange
{
    /** Days before the term ends when Today starts offering the guide; half the term, in shorter ones. */
    public const DAYS_BEFORE = 28;

    /** Days of the new term when it still does. */
    public const DAYS_AFTER = 7;

    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly StudentList $list,
        private readonly Renewals $renewals,
    ) {}

    /** The term to close: the running (or last) one, or the one before in the first days of a new one. */
    public function closing(): ?Term
    {
        $today = $this->scheduler->today();
        $running = Term::query()->where('starts_on', '<=', $today->toDateString())->orderByDesc('starts_on')->first();
        if ($running === null || ! $this->justStarted($running, $today)) {
            return $running;
        }

        return $this->list->previousTerm($running) ?? $running;
    }

    public function next(Term $term): ?Term
    {
        return Term::query()->where('starts_on', '>', $term->starts_on->toDateString())->orderBy('starts_on')->first();
    }

    /**
     * Every active student who is in the term until its end, by name: their
     * classes there (whether those still run, whether they are in them in the new
     * term, and whether they joined one after
     * being enrolled in the new term, where they are not in it), what a manager
     * marked, whether they are in the new term already and when they were last reminded.
     *
     * @return list<Renewing>
     */
    public function students(Term $term, ?Term $next): array
    {
        $answers = RenewalAnswer::query()->where('term_id', $term->id)->get()->keyBy('user_id');
        $there = $next ? Enrolment::query()->where('term_id', $next->id)->get()->groupBy('user_id') : collect();
        // Every enrolment of the term: a change of role starts a new one in the same class.
        $joined = Enrolment::query()->where('term_id', $term->id)->orderByDesc('created_at')->get()
            ->mapWithKeys(fn (Enrolment $e) => [$e->user_id.'-'.$e->dance_class_id => $e->created_at]);

        return Enrolment::query()->where('term_id', $term->id)->toTermEnd()
            ->whereHas('user', fn ($q) => $q->where('active', true))
            ->with(['user', 'danceClass.discipline', 'danceClass.level', 'danceClass.room'])->get()
            // Its class may have been deleted since the line above read the enrolments.
            ->reject(fn (Enrolment $e) => $e->danceClass === null)
            ->groupBy('user_id')
            ->map(fn (Collection $mine, int $id) => [
                'id' => $id,
                'name' => $mine->first()->user->name,
                'going_on' => $answers->get($id)?->going_on,
                'enrolled' => $this->enrolled($mine, $there->get($id, collect())),
                'reminded_at' => $answers->get($id)?->reminded_at?->toIso8601ZuluString(),
                'classes' => $mine->sortBy(fn (Enrolment $e) => [$e->danceClass->weekday, $e->danceClass->starts_at])
                    ->map(fn (Enrolment $e) => [
                        'class' => ClassSummary::of($e->danceClass),
                        'role' => $e->role?->value,
                        'runs' => $e->danceClass->active,
                        'enrolled' => $there->get($id)?->contains('dance_class_id', $e->dance_class_id) ?? false,
                        'added_later' => $e->danceClass->active && $there->has($id)
                            && $this->addedLater($there[$id], $e->dance_class_id, $joined[$id.'-'.$e->dance_class_id]),
                    ])->values()->all(),
            ])
            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)->values()->all();
    }

    /**
     * Is there nothing left to enrol them in?
     *
     * @param  Collection<int, Enrolment>  $mine  theirs in the term that ends
     * @param  Collection<int, Enrolment>  $there  theirs in the new one
     */
    private function enrolled(Collection $mine, Collection $there): bool
    {
        $left = $mine->filter(fn (Enrolment $e) => $e->danceClass->active && ! $there->contains('dance_class_id', $e->dance_class_id));

        return $there->contains('from_waitlist', false) || ($there->isNotEmpty() && $left->isEmpty());
    }

    /**
     * Did they join this class after being enrolled in the new term, without
     * being in it there? A class they already had by then was left out on purpose.
     *
     * @param  Collection<int, Enrolment>  $there  theirs in the new term
     */
    private function addedLater(Collection $there, int $classId, ?CarbonInterface $joined): bool
    {
        $renewed = $there->where('from_waitlist', false)->min('created_at');

        return $joined !== null && $renewed !== null && $joined->greaterThan($renewed) && ! $there->contains('dance_class_id', $classId);
    }

    /** Marks whether a student goes on; null takes the mark back. */
    public function mark(Term $term, User $student, ?bool $goingOn): void
    {
        abort_unless(Enrolment::query()->where('term_id', $term->id)->where('user_id', $student->id)->exists(), 404);
        abort_unless($student->active, 422, __('students.inactive'));
        RenewalAnswer::query()->updateOrCreate(['term_id' => $term->id, 'user_id' => $student->id], ['going_on' => $goingOn]);
    }

    /**
     * Enrols everyone marked as going on who is not in the new term yet: the
     * same classes (those that still run), role, partner and way to pay. Says who was skipped and why.
     *
     * @return array{students: int, enrolments: int, skipped: list<Skipped>}
     */
    public function enrol(Term $term, Term $next): array
    {
        $ids = array_column(array_filter($this->students($term, $next), $this->waiting(...)), 'id');

        ['created' => $created, 'students' => $students, 'skipped' => $skipped] = $this->renewals->copy($term->id, $next, null, $ids);

        return ['students' => $students, 'enrolments' => $created, 'skipped' => $skipped];
    }

    /**
     * What is left to do, for "Needs attention": from four weeks before the
     * term ends (half a term, for monthly ones) until the new one has run for
     * a week. Null when it is not time, or when nothing is left.
     *
     * @return array{term: string, ends_on: string, next: string|null, unanswered: int, to_enrol: int}|null
     */
    public function attention(): ?array
    {
        $today = $this->scheduler->today();
        $term = $this->closing();
        if ($term === null || $today->lessThan($term->ends_on->subDays($this->daysBefore($term)))) {
            return null;
        }
        $next = $this->next($term);
        if ($next && $today->greaterThanOrEqualTo($next->starts_on->addDays(self::DAYS_AFTER))) {
            return null;
        }
        $students = collect($this->students($term, $next));
        $unanswered = $students->filter(fn (array $s) => ! $s['enrolled'] && $s['going_on'] === null)->count();
        $toEnrol = $students->filter($this->waiting(...))->count();
        if ($next && ! $unanswered && ! $toEnrol) {
            return null;
        }

        return [
            'term' => $term->name,
            'ends_on' => $term->ends_on->toDateString(),
            'next' => $next?->name,
            'unanswered' => $unanswered,
            'to_enrol' => $toEnrol,
        ];
    }

    /**
     * Goes on, not enrolled yet, and with a class that still runs.
     *
     * @param  Renewing  $s
     */
    private function waiting(array $s): bool
    {
        return $s['going_on'] === true && ! $s['enrolled'] && in_array(true, array_column($s['classes'], 'runs'), true);
    }

    private function daysBefore(Term $term): int
    {
        return min(self::DAYS_BEFORE, (int) ceil($term->starts_on->diffInDays($term->ends_on) / 2));
    }

    private function justStarted(Term $term, CarbonImmutable $today): bool
    {
        return $today->lessThan($term->starts_on->addDays(self::DAYS_AFTER));
    }
}
