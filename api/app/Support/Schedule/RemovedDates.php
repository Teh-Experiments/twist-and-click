<?php

namespace App\Support\Schedule;

use App\Enums\CancelReason;
use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RemovedDate;
use App\Models\RemovedDateNotice;
use App\Models\TeacherAbsence;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * A term shortened by mistake, or a class moved to another day, loses its
 * dates to come; put right, it has them again (SessionScheduler). People were
 * told that one of them was cancelled, and a teacher had said that they can't
 * teach another: neither may come back as an ordinary class. Spots and
 * visitors do go: the manager was asked about them (RemovalImpact).
 */
class RemovedDates
{
    /**
     * Before these dates of a class go.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @param  bool  $students  the students' notices too: not when the class changes day, which tells them that theirs no longer count
     */
    public function keep(DanceClass $class, Collection $sessions, bool $students, CarbonImmutable $today): void
    {
        RemovedDate::query()->where('date', '<', $today->toDateString())->delete();
        if ($sessions->isEmpty()) {
            return;
        }
        $ids = $sessions->pluck('id');
        $teachers = TeacherAbsence::query()->whereIn('class_session_id', $ids)->get()->toBase()->groupBy('class_session_id');
        $away = $students ? Absence::query()->whereIn('class_session_id', $ids)->get()->toBase()->groupBy('class_session_id') : collect();
        foreach ($sessions as $session) {
            $cancelled = $session->cancel_reason === CancelReason::Manual;
            // Whoever was going to teach it instead does not come back with it, so it is to be sorted out again.
            $sorted = $session->hasOwnTeachers() ? ['handled_at' => null] : [];
            $notices = [
                ...$teachers->get($session->id, collect())->map(fn (TeacherAbsence $a) => ['teaches' => true] + $sorted + $a->only(['user_id', 'note', 'handled_at'])),
                ...$away->get($session->id, collect())->map(fn (Absence $a) => ['teaches' => false] + $a->only(['user_id', 'noticed_at', 'late', 'recorded_by'])),
            ];
            if ($cancelled || $notices !== []) {
                RemovedDate::query()->create(['dance_class_id' => $class->id, 'date' => $session->date, 'cancelled' => $cancelled])->notices()->createMany($notices);
            }
        }
    }

    /** @return Collection<string, RemovedDate> what the class lost, by date */
    public function of(DanceClass $class): Collection
    {
        return RemovedDate::query()->with('notices')->where('dance_class_id', $class->id)->get()->toBase()
            ->keyBy(fn (RemovedDate $r) => $r->date->toDateString());
    }

    /** Saves a date that is there again as it was when it went. */
    public function restore(ClassSession $session, RemovedDate $was): void
    {
        if ($was->cancelled) {
            $session->fill(['status' => SessionStatus::Cancelled, 'cancel_reason' => CancelReason::Manual, 'holiday_id' => null]);
        }
        $session->save();
        foreach ($was->notices as $notice) {
            /** @var RemovedDateNotice $notice */
            if (! $notice->teaches && ! $this->comes($notice->user_id, $session)) {
                continue;
            }
            $notice->teaches
                ? TeacherAbsence::query()->create(['class_session_id' => $session->id] + $notice->only(['user_id', 'note', 'handled_at']))
                : Absence::query()->create(['class_session_id' => $session->id] + $notice->only(['user_id', 'noticed_at', 'late', 'recorded_by']));
        }
        $was->delete();
    }

    /** Is the student still in the class that day? */
    private function comes(int $userId, ClassSession $session): bool
    {
        $day = $session->date->toDateString();

        return Enrolment::query()->where('user_id', $userId)->where('dance_class_id', $session->dance_class_id)->where('term_id', $session->term_id)
            ->where(fn ($q) => $q->whereNull('starts_on')->orWhere('starts_on', '<=', $day))
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', $day))->exists();
    }
}
