<?php

namespace App\Support\Schedule;

use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Term;
use App\Support\Partners\BulletinBoard;
use App\Support\Partners\CoupleDates;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * New dates for a term, and what they do to the classes and students in it:
 * the dates left outside go, and so do the enrolments and couples that no
 * longer have a day in it. What was already held stays.
 */
class TermDates
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly CoupleDates $coupleDates,
        private readonly RemovalImpact $impact,
    ) {}

    /**
     * What to ask before saving this term with its unsaved dates, or null
     * when that takes nothing from anyone.
     *
     * @return array{message: string, confirm_required: bool, impact: array{sessions: int, absences: int, spots: int, visitors: int, students: int, busy: int, changed: int}}|null
     */
    public function question(Term $term): ?array
    {
        $removed = $this->scheduler->removedByTerm($term);

        return $this->impact->question($this->impact->of($removed, $this->leftOutside($term)->unique('user_id')->count()), 'school.term_change_removes', $removed);
    }

    public function save(Term $term): void
    {
        DB::transaction(function () use ($term) {
            $term->save();
            $this->scheduler->syncTerm($term);
            if ($term->wasChanged(['starts_on', 'ends_on'])) {
                $this->fitStudents($term);
                BulletinBoard::followTerm($term);
            }
        });
    }

    private function fitStudents(Term $term): void
    {
        $touched = $this->leftOutside($term)->each->delete();
        // A start or end on or past the term's own is stored empty, which means the same.
        foreach ($this->dated($term) as $e) {
            $e->fill([
                'starts_on' => $e->starts_on?->greaterThan($term->starts_on) ? $e->starts_on : null,
                'ends_on' => $e->ends_on?->lessThan($term->ends_on) ? $e->ends_on : null,
            ]);
            if ($e->isDirty()) {
                $e->save();
                $touched->push($e);
            }
        }
        foreach ($touched as $e) {
            $this->coupleDates->trim($e->user_id, $e->dance_class_id, $term->id);
        }
        ClassCouple::query()->where('term_id', $term->id)
            ->where('starts_on', '>', $term->ends_on->toDateString())->get()
            ->each(fn (ClassCouple $c) => $this->coupleDates->trim($c->first_user_id, $c->dance_class_id, $term->id));
    }

    /**
     * Enrolments with no day inside the term's dates, and no class held yet.
     *
     * @return Collection<int, Enrolment>
     */
    private function leftOutside(Term $term): Collection
    {
        return $this->dated($term)
            ->filter(fn (Enrolment $e) => $e->firstDay()->greaterThan($term->ends_on) || $e->lastDay()->lessThan($term->starts_on))
            ->values();
    }

    /**
     * The enrolments with a start or an end of their own, without the ones
     * outside the term's dates that had classes: those are history.
     *
     * @return Collection<int, Enrolment>
     */
    private function dated(Term $term): Collection
    {
        return Enrolment::query()->where('term_id', $term->id)
            ->where(fn ($q) => $q->whereNotNull('starts_on')->orWhereNotNull('ends_on'))
            ->get()->toBase()
            ->each(fn (Enrolment $e) => $e->setRelation('term', $term))
            ->reject(fn (Enrolment $e) => ! $e->overlaps($term->starts_on, $term->ends_on) && $this->hadClass($e))
            ->values();
    }

    private function hadClass(Enrolment $enrolment): bool
    {
        return ClassSession::query()
            ->where('dance_class_id', $enrolment->dance_class_id)->where('term_id', $enrolment->term_id)
            // An empty start or end is the term's own, whatever it was then.
            ->when($enrolment->starts_on, fn ($q, $day) => $q->where('date', '>=', $day->toDateString()))
            ->when($enrolment->ends_on, fn ($q, $day) => $q->where('date', '<=', $day->toDateString()))
            ->where('starts_at', '<=', now())
            ->exists();
    }
}
