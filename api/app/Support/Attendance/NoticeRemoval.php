<?php

namespace App\Support\Attendance;

use App\Enums\DanceRole;
use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\Enrolment;

/**
 * What the school should know before it takes an absence notice away: the
 * student has already used the recovery it gave, it can't be put back as it
 * was (the class is cancelled, or noted again it would be late), it is the
 * student's own word, or someone has taken the place it opened, so there would
 * be one person too many. What the school has just noted by mistake goes at once.
 */
class NoticeRemoval
{
    public function __construct(
        private readonly Recoveries $recoveries,
        private readonly Absences $absences,
        private readonly Rosters $rosters,
    ) {}

    /** What to say, and ask, before going on; null when there is nothing. */
    public function question(Absence $absence): ?string
    {
        $name = ['name' => $absence->user->name];
        $texts = [];
        if ($this->recoveries->spent($absence)) {
            $texts[] = (string) __('absences.remove_used', $name);
        } elseif ($absence->session->status !== SessionStatus::Scheduled) {
            $texts[] = (string) __('absences.remove_cancelled', $name);
        } elseif (! $absence->late && $this->absences->isPastDeadline($absence->session)) {
            // In time then, and late if it were given now.
            $texts[] = (string) __('absences.remove_late', $name);
        } elseif ($absence->recorded_by === null && ! $this->absences->hasStarted($absence->session)) {
            $texts[] = (string) __('absences.remove_theirs', $name);
        }
        if ($this->placeTaken($absence)) {
            $texts[] = (string) __('absences.remove_covered', $name);
        }

        return $texts === [] ? null : implode("\n\n", $texts);
    }

    /** With them back, would the class to come have more in their role than it can pair, because someone covers it? */
    private function placeTaken(Absence $absence): bool
    {
        if ($this->absences->hasStarted($absence->session)) {
            return false;
        }
        $roster = $this->rosters->of($absence->session);
        $role = $roster->enrolments->first(fn (Enrolment $e) => $e->user_id === $absence->user_id)?->role;
        if ($role === null || $role === DanceRole::Both) {
            return false;
        }
        $counts = $roster->counts();
        [$own, $other] = $role === DanceRole::Leader ? ['leader', 'follower'] : ['follower', 'leader'];

        return $counts->claimed->{$own} > 0 && $counts->coming->{$own} + 1 > $counts->coming->{$other} + $counts->coming->both;
    }
}
