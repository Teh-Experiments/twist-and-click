<?php

namespace App\Support\Partners;

use App\Enums\PartnerRequestStatus;
use App\Models\ClassCouple;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * A student leaves a class, or the school: their partner there goes on alone,
 * and is told so. What they had asked for there goes too.
 */
class Partings
{
    public function __construct(private readonly Couples $couples, private readonly PartnerNotices $notices) {}

    /**
     * The couples these enrolments have still to dance, asked before the student leaves.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     * @return Collection<int, ClassCouple>
     */
    public function of(Collection $enrolments): Collection
    {
        return $enrolments->flatMap(fn (Enrolment $e) => $this->couples->ofStudent($e->user_id, $e->dance_class_id, $e->term_id)
            ->reject(fn (ClassCouple $c) => $c->lastDay()->lessThan($this->couples->nextDay($c->dance_class_id, $c->term))))->toBase()->unique('id')->values();
    }

    /**
     * Once they have left: each partner hears of a class once, with the terms it is about.
     *
     * @param  Collection<int, ClassCouple>  $couples
     */
    public function tell(User $student, Collection $couples): void
    {
        $couples->groupBy(fn (ClassCouple $c) => $c->dance_class_id.'-'.$c->partnerIdOf($student->id))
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
            $this->drop(PartnerRequest::query()->open()->where('user_id', $e->user_id)
                ->where('dance_class_id', $e->dance_class_id)->where('term_id', $e->term_id)->get());
        }
    }

    /** What anybody had asked in a class that is no longer given. */
    public function dropRequestsIn(DanceClass $class): void
    {
        $this->drop(PartnerRequest::query()->open()->where('dance_class_id', $class->id)->get());
    }

    /** They had agreed to be somebody's partner and leave the school: it can't be any more. */
    public function dropAgreed(User $student): void
    {
        foreach (PartnerRequest::query()->with(['user', 'term', 'danceClass'])->where('partner_id', $student->id)->where('status', PartnerRequestStatus::Accepted)->get() as $request) {
            $request->update(['status' => PartnerRequestStatus::Rejected]);
            $this->notices->rejected($request, $student, agreed: true);
        }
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
