<?php

namespace App\Support\Partners;

use App\Enums\PartnerRequestStatus;
use App\Models\ClassCouple;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\User;
use App\Support\Schedule\SchoolClock;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * A student leaves a class, or the school: their partner there goes on alone,
 * and is told so. What they had asked for there goes too.
 */
class Partings
{
    public function __construct(
        private readonly Couples $couples,
        private readonly PartnerNotices $notices,
        private readonly SchoolClock $clock,
    ) {}

    /**
     * The couples these enrolments have still to dance, asked before the student leaves.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     * @return Collection<int, ClassCouple>
     */
    public function of(Collection $enrolments): Collection
    {
        return $enrolments->flatMap(fn (Enrolment $e) => $this->couples->ofStudent($e->user_id, $e->dance_class_id, $e->term_id)
            ->filter(fn (ClassCouple $couple) => $this->goesOn($couple)))->toBase()->unique('id')->values();
    }

    private function goesOn(ClassCouple $couple): bool
    {
        return ! $couple->lastDay()->lessThan($this->couples->nextDay($couple->dance_class_id, $couple->term));
    }

    /**
     * Once they have left: each partner hears of a class once, with the terms
     * it is about. Not of one where they are still a couple, as when what was
     * deleted is the time before a change of role.
     *
     * @param  Collection<int, ClassCouple>  $couples
     */
    public function tell(User $student, Collection $couples): void
    {
        $together = ClassCouple::query()->with('term')->whereKey($couples->pluck('id'))->get()->filter(fn (ClassCouple $couple) => $this->goesOn($couple))->pluck('id');
        $couples->whereNotIn('id', $together)->groupBy(fn (ClassCouple $c) => $c->dance_class_id.'-'.$c->partnerIdOf($student->id))
            ->each(fn (Collection $same) => $this->notices->left($student, $same->sortBy(fn (ClassCouple $c) => $c->term->starts_on->toDateString())->values()));
    }

    /**
     * What the student had asked in classes they are no longer in.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     */
    public function dropRequests(Collection $enrolments): void
    {
        foreach ($enrolments as $e) {
            if ($this->couples->enrolmentOf($e->user_id, $e->danceClass, $e->term) !== null) {
                continue; // still there
            }
            $this->drop($this->running()->open()->where('user_id', $e->user_id)
                ->where('dance_class_id', $e->dance_class_id)->where('term_id', $e->term_id)->get());
        }
    }

    /** What anybody had asked in a class that is no longer given. */
    public function dropRequestsIn(DanceClass $class): void
    {
        $this->drop($this->running()->open()->where('dance_class_id', $class->id)->get());
    }

    /** They had agreed to be somebody's partner and leave the school: it can't be any more. */
    public function dropAgreed(User $student): void
    {
        foreach ($this->running()->with(['user', 'term', 'danceClass'])->where('partner_id', $student->id)->where('status', PartnerRequestStatus::Accepted)->get() as $request) {
            $request->update(['status' => PartnerRequestStatus::Rejected]);
            $this->notices->rejected($request, $student, agreed: true);
        }
    }

    /**
     * Those of terms that are not over: the rest are history, and nobody is told of them.
     *
     * @return Builder<PartnerRequest>
     */
    private function running(): Builder
    {
        return PartnerRequest::query()->whereHas('term', fn ($q) => $q->where('ends_on', '>=', $this->clock->today()->toDateString()));
    }

    /** @param  EloquentCollection<int, PartnerRequest>  $requests */
    private function drop(EloquentCollection $requests): void
    {
        foreach ($requests->load(['user', 'term', 'danceClass']) as $request) {
            $request->delete();
            if ($partner = $request->askedOf()) {
                $this->notices->withdrawn($request, $partner);
            }
        }
    }
}
