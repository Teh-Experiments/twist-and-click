<?php

namespace App\Support\Enrolment;

use App\Models\ClassCouple;
use App\Models\Enrolment;
use App\Models\User;
use App\Support\Partners\Couples;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** A student's new role in a class, from its next date on: the classes already held keep the old one. */
class RoleChanges
{
    public function __construct(
        private readonly SchoolClock $clock,
        private readonly SessionScheduler $scheduler,
        private readonly Couples $couples,
    ) {}

    /**
     * When classes were already held in the old role, the enrolment is split
     * in two so they keep it. When none was, the role just changes; if that
     * undoes an earlier split, the two halves become one enrolment again. A
     * role that does not fit the student's partner is refused: swap both, or
     * unlink them first.
     */
    public function change(Enrolment $enrolment, ?string $role): Enrolment
    {
        return DB::transaction(function () use ($enrolment, $role) {
            User::lock($enrolment->user_id);
            // As it is now: another change may have split it while this one waited.
            $enrolment = Enrolment::query()->findOrFail($enrolment->id);
            $this->couples->assertFits($enrolment, $role);

            return $this->set($enrolment, $role);
        }, attempts: 3);
    }

    /** A couple changes roles with each other, from the next date on. */
    public function swap(ClassCouple $couple): void
    {
        DB::transaction(function () use ($couple) {
            User::lock($couple->first_user_id, $couple->second_user_id);
            $couple = ClassCouple::query()->with(['term', 'danceClass'])->findOrFail($couple->id);
            if ($couple->lastDay()->lessThan($this->couples->nextDay($couple->dance_class_id, $couple->term))) {
                // A page opened before they were unlinked.
                throw ValidationException::withMessages(['partner' => __('couples.not_linked')]);
            }
            [$first, $second] = $this->couples->enrolmentsOf($couple);
            [$one, $other] = [$first->role?->value, $second->role?->value];
            $this->set($first, $other);
            $this->set($second, $one);
        }, attempts: 3);
    }

    private function set(Enrolment $enrolment, ?string $role): Enrolment
    {
        $enrolment->loadMissing('term');
        if ($enrolment->role?->value === $role) {
            return $enrolment;
        }

        $next = $this->scheduler->firstOpenDay($enrolment->dance_class_id, $enrolment->term_id);
        if ($enrolment->lastDay()->lessThan($next)) {
            return $this->correct($enrolment, $role);
        }
        if (! $enrolment->hadClassBefore($next)) {
            $enrolment->update(['role' => $role]);

            return $this->joinPrevious($enrolment);
        }

        $until = $enrolment->ends_on;
        $enrolment->update(['ends_on' => $next->subDay()]);

        return Enrolment::query()->create([
            'user_id' => $enrolment->user_id,
            'dance_class_id' => $enrolment->dance_class_id,
            'term_id' => $enrolment->term_id,
            'role' => $role,
            'starts_on' => $next,
            'ends_on' => $until,
            'price_unit' => $enrolment->price_unit,
            'from_waitlist' => $enrolment->from_waitlist,
        ]);
    }

    /**
     * An enrolment that is over. In a past term, the new role is a correction
     * of its records. In a term still running it is most likely a page opened
     * before an earlier change: what was danced stays as it was, and the same
     * change sent twice is done once.
     */
    private function correct(Enrolment $enrolment, ?string $role): Enrolment
    {
        if (! $enrolment->term->ends_on->lessThan($this->clock->today())) {
            $now = $this->couples->enrolmentOf($enrolment->user_id, $enrolment->danceClass, $enrolment->term);
            if ($now && $now->role?->value === $role) {
                return $now;
            }
            throw ValidationException::withMessages(['role' => __('students.role_over')]);
        }
        $enrolment->update(['role' => $role]);

        return $enrolment;
    }

    /**
     * Join an enrolment to the one that ended the day before it starts, when
     * they are otherwise the same. The earlier one stays, with the later end.
     */
    private function joinPrevious(Enrolment $enrolment): Enrolment
    {
        $previous = Enrolment::query()
            ->where('user_id', $enrolment->user_id)
            ->where('dance_class_id', $enrolment->dance_class_id)
            ->where('term_id', $enrolment->term_id)
            ->where('role', $enrolment->role)
            ->where('price_unit', $enrolment->price_unit)
            ->where('ends_on', $enrolment->firstDay()->subDay()->toDateString())
            ->first();
        if (! $previous) {
            return $enrolment;
        }

        $until = $enrolment->ends_on;
        $enrolment->delete();
        $previous->update(['ends_on' => $until]);

        return $previous;
    }
}
