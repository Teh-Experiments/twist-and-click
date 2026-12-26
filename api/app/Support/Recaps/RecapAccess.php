<?php

namespace App\Support\Recaps;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\SessionRecap;
use App\Models\Setting;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\TeacherAccess;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * Who may watch a recap and who may add one.
 *
 * Students watch those of the dates they were on the class list for, absent
 * or on a pause included (they are who needs them most), and of the open
 * spots they took. Teachers watch and manage those of the dates they see
 * (TeacherAccess), managers all. A recap is gone the school's number of
 * days after its class, at once, even before the cleanup deletes the file;
 * a school can also keep them with no last day.
 */
class RecapAccess
{
    public function __construct(private readonly SessionScheduler $scheduler, private readonly TeacherAccess $teachers) {}

    public static function enabled(): bool
    {
        return (bool) (Setting::loaded()->recaps_enabled ?? false);
    }

    /** Days a recap stays after its class; null when the school keeps them with no last day. */
    public static function days(): ?int
    {
        $settings = Setting::loaded();

        return $settings === null ? 60 : $settings->recap_days;
    }

    /** The oldest class date whose recap is still kept today; null when all are. */
    public static function firstDay(CarbonImmutable $today): ?CarbonImmutable
    {
        $days = self::days();

        return $days === null ? null : $today->subDays($days);
    }

    /** The last day a recap of this date can be watched; null when there is none. */
    public static function lastDay(ClassSession $session): ?CarbonImmutable
    {
        $days = self::days();

        return $days === null ? null : $session->date->addDays($days);
    }

    /** Is a recap of this date still kept today? */
    public function kept(ClassSession $session): bool
    {
        $lastDay = self::lastDay($session);

        return $lastDay === null || $lastDay->toDateString() >= $this->scheduler->today()->toDateString();
    }

    /**
     * The finished recaps this person may watch. With recaps switched off,
     * only managers still see them, to delete them.
     *
     * @return Builder<SessionRecap>
     */
    public function visibleTo(User $user): Builder
    {
        $firstDay = self::firstDay($this->scheduler->today())?->toDateString();
        $query = SessionRecap::query()->where('state', SessionRecap::READY);
        if ($user->isManager()) {
            return $firstDay === null ? $query : $query->whereHas('session', fn ($q) => $q->where('date', '>=', $firstDay));
        }
        if (! self::enabled()) {
            return $query->whereRaw('1 = 0');
        }

        return $query->whereHas('session', function (Builder $q) use ($user, $firstDay) {
            /** @var Builder<ClassSession> $q */
            $q->when($firstDay !== null, fn ($d) => $d->where('date', '>=', $firstDay));
            $user->isTeacher() ? $this->teachers->sessions($q, $user) : $this->attendedBy($q, $user);
        });
    }

    public function canWatch(User $user, SessionRecap $recap): bool
    {
        return $this->visibleTo($user)->whereKey($recap->id)->exists();
    }

    /** May this person add, change and delete the recap of this date? */
    public function manages(User $user, ClassSession $session): bool
    {
        return $user->isManager() || ($user->isTeacher() && $this->teachers->canSee($user, $session));
    }

    /** Can this date have a recap now: it took place, has ended and is not too old to be kept. */
    public function open(ClassSession $session): bool
    {
        return self::enabled()
            && $session->status === SessionStatus::Scheduled
            && $session->ends_at->isPast()
            && $this->kept($session);
    }

    /**
     * Dates the student was on the class list for, or took a spot in.
     *
     * @param  Builder<ClassSession>  $sessions
     */
    private function attendedBy(Builder $sessions, User $student): void
    {
        $sessions->where(fn ($q) => $q
            ->whereExists(fn ($e) => $e->selectRaw('1')->from('enrolments')
                ->where('enrolments.user_id', $student->id)
                ->whereColumn('enrolments.dance_class_id', 'class_sessions.dance_class_id')
                ->whereColumn('enrolments.term_id', 'class_sessions.term_id')
                ->where(fn ($d) => $d->whereNull('enrolments.starts_on')->orWhereColumn('enrolments.starts_on', '<=', 'class_sessions.date'))
                ->where(fn ($d) => $d->whereNull('enrolments.ends_on')->orWhereColumn('enrolments.ends_on', '>=', 'class_sessions.date')))
            ->orWhereHas('spotClaims', fn ($c) => $c->where('user_id', $student->id)->whereNull('released_at')));
    }
}
