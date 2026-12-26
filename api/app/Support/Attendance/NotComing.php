<?php

namespace App\Support\Attendance;

use App\Enums\NoticeGroup;
use App\Mail\SpotFreed;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Partners\PartnerNotices;
use App\Support\Push\Notices;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Someone expected at a class is not coming, or is after all, whoever says
 * so (the student, a teacher or a manager): it is recorded, their partner
 * is told, and so is whoever waits for the spot that opens. Once the class
 * has started there is nobody left to tell.
 */
class NotComing
{
    public function __construct(
        private readonly Absences $absences,
        private readonly OpenSpots $spots,
        private readonly PartnerNotices $partners,
        private readonly SpotAlerts $alerts,
        private readonly Notices $notices,
    ) {}

    /** A student's absence notice; $staff is who recorded it for them, if anyone. */
    public function report(User $student, ClassSession $session, ?User $staff = null): Absence
    {
        $absence = $this->absences->report($student, $session, $staff);
        $this->spotOpens($absence, $session);
        $this->partners->absent($student, $session);

        return $absence;
    }

    /**
     * The same for several of their classes at once, all or none.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return Collection<int, Absence> each with its session loaded
     */
    public function reportAll(User $student, Collection $sessions): Collection
    {
        $absences = DB::transaction(fn () => $sessions->map(
            fn (ClassSession $s) => $this->absences->report($student, $s)->setRelation('session', $s),
        ), attempts: 3);
        $absences->each(fn (Absence $a) => $this->spotOpens($a, $a->session));
        $this->partners->absentOn($student, $sessions);

        return $absences;
    }

    /** They come after all. Students can say so until the deadline; the school at any time. */
    public function withdraw(Absence $absence, bool $bySchool = false): void
    {
        $this->absences->withdraw($absence, $bySchool);
        $this->partners->back($absence->user, $absence->session);
    }

    /** Someone covering an open spot gives it back, or a manager frees it: then they are told not to come. */
    public function giveBack(SpotClaim $claim, ?User $manager = null): void
    {
        $this->spots->release($claim, $manager);
        if ($manager !== null && $claim->user->active && ! $this->absences->hasStarted($claim->session)) {
            $this->notices->tell($claim->user, new SpotFreed($claim->session), NoticeGroup::Classes, 'spot_freed', $claim->session->starts_at);
        }
        $this->alerts->soon($claim->session);
    }

    /** Past the deadline the spot opens at once: tell whoever is waiting for it. */
    private function spotOpens(Absence $absence, ClassSession $session): void
    {
        if ($absence->late && ! $this->absences->hasStarted($session)) {
            $this->alerts->soon($session);
        }
    }
}
