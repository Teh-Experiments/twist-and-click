<?php

namespace App\Support\Partners;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\User;
use App\Support\Attendance\Pauses;
use Carbon\CarbonImmutable;

/**
 * A partner is told that a student is coming after all some minutes later, in
 * case they change their mind. By then the class can be off, or the student
 * away again, out of the class or with somebody else.
 */
class StillComing
{
    public function __construct(private readonly Couples $couples, private readonly Pauses $pauses) {}

    /** The first class from this one to that day which they will dance together, if any is left. */
    public function firstClass(int $studentId, User $partner, ClassSession $from, string $until): ?ClassSession
    {
        $days = ClassSession::query()->where('dance_class_id', $from->dance_class_id)
            ->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())
            ->whereBetween('date', [$from->date->toDateString(), $until])
            ->orderBy('starts_at')->get();
        $couples = $this->couples->on($days, $studentId);
        $pauses = $this->pauses->of([$studentId]);
        $notices = Absence::query()->where('user_id', $studentId)->whereIn('class_session_id', $days->modelKeys())->pluck('class_session_id');

        return $days->first(fn (ClassSession $s) => $couples[$s->id]->first()?->partnerIdOf($studentId) === $partner->id
            && ! $notices->contains($s->id)
            && ! Pauses::covers($pauses, $studentId, $s->date->toDateString()));
    }
}
