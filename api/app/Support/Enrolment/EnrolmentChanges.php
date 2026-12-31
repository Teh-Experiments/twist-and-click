<?php

namespace App\Support\Enrolment;

use App\Models\Enrolment;
use App\Models\User;
use App\Support\Attendance\HeldSpots;
use App\Support\Partners\CoupleDates;
use App\Support\Waitlist\Waitlist;
use Illuminate\Support\Facades\DB;

/** A manager corrects an enrolment: its price option, its dates or its role. Signing up, moving and leaving are in Enrolments. */
class EnrolmentChanges
{
    public function __construct(
        private readonly EnrolmentRules $rules,
        private readonly RoleChanges $roles,
        private readonly CoupleDates $coupleDates,
        private readonly HeldSpots $held,
        private readonly Waitlist $waitlist,
    ) {}

    /**
     * All of it or nothing: a refused date must not leave a new price behind.
     *
     * @param  array{price_unit?: string|null, starts_on?: string|null, ends_on?: string|null, role?: string|null}  $data  only what changes
     * @return Enrolment a new one when a role changes from the next date on
     */
    public function apply(Enrolment $enrolment, array $data): Enrolment
    {
        return DB::transaction(function () use ($enrolment, $data) {
            User::lock($enrolment->user_id);
            // As it is now: another change may have been saved while this one waited.
            $enrolment->unsetRelation('couple')->refresh()->load(['term', 'user', 'danceClass.discipline']);
            if (array_key_exists('price_unit', $data)) {
                $this->rules->assertOffered($enrolment->term, $data['price_unit']);
                $enrolment->update(['price_unit' => $data['price_unit']]);
            }
            if (array_key_exists('starts_on', $data) || array_key_exists('ends_on', $data)) {
                $this->moveDates($enrolment, $data + ['starts_on' => $enrolment->starts_on?->toDateString(), 'ends_on' => $enrolment->ends_on?->toDateString()]);
            }

            return array_key_exists('role', $data)
                ? $this->roles->change($enrolment, $this->rules->roleFor($enrolment->danceClass, $data['role'])) : $enrolment;
        }, attempts: 3);
    }

    /** @param  array{starts_on: string|null, ends_on: string|null, ...}  $data */
    private function moveDates(Enrolment $enrolment, array $data): void
    {
        $span = $this->rules->normalisedSpan(['starts_on' => $data['starts_on'], 'ends_on' => $data['ends_on']], $enrolment->term);
        $this->rules->assertSpan($enrolment->user, $enrolment->danceClass, $enrolment->term, $span['starts_on'], $span['ends_on'], $enrolment);
        $before = $enrolment->replicate()->setRelation('term', $enrolment->term);
        $enrolment->fill($span);
        $longer = $enrolment->lastDay()->greaterThan($before->lastDay());
        // Whoever has left the school can have their dates corrected, never be put back in a class.
        if ($longer) {
            $this->rules->assertEnrollable($enrolment->user);
        }
        $enrolment->save();
        // In the class to the end now: nothing left to wait for.
        if ($longer && ! $enrolment->lastDay()->lessThan($enrolment->term->ends_on)) {
            $this->waitlist->leaveOnceIn($enrolment);
        }
        $this->coupleDates->trim($enrolment->user_id, $enrolment->dance_class_id, $enrolment->term_id, $before);
        $this->held->releaseEnrolled($enrolment);
    }
}
