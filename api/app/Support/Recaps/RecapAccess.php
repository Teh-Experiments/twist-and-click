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
 * Who may see a recap (a video, notes or both) and who may add one.
 *
 * Students see those of the dates they were on the class list for, absent
 * or on a pause included (they are who needs them most), and of the open
 * spots they took. Teachers see and manage those of the dates they see
 * (TeacherAccess), managers all. A video is gone the school's number of
 * days after its class, at once, even before the cleanup deletes the file;
 * a school can also keep them with no last day. Notes take no space: they
 * have no last day, and a school that has not switched videos on has them too.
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
     * The finished recaps this person may see, with notes or a video that is
     * still kept. With videos switched off, only managers still get them, to
     * delete them.
     *
     * @return Builder<SessionRecap>
     */
    public function visibleTo(User $user): Builder
    {
        $query = $this->shown(self::enabled() || $user->isManager());
        if ($user->isManager()) {
            return $query;
        }

        return $query->whereHas('session', function (Builder $q) use ($user) {
            /** @var Builder<ClassSession> $q */
            $user->isTeacher() ? $this->teachers->sessions($q, $user) : $this->attendedBy($q, $user);
        });
    }

    /**
     * The finished recaps with something to show today: notes, or with
     * $videos a video that is still kept.
     *
     * @return Builder<SessionRecap>
     */
    public function shown(bool $videos): Builder
    {
        return SessionRecap::query()->where('state', SessionRecap::READY)
            ->where(fn (Builder $q) => $q->whereNotNull('note')->when($videos, fn (Builder $v) => $v->orWhere(fn (Builder $w) => $this->withVideo($w))));
    }

    /**
     * Only the ones with a video that is still kept.
     *
     * @param  Builder<SessionRecap>  $recaps
     * @return Builder<SessionRecap>
     */
    public function withVideo(Builder $recaps): Builder
    {
        $firstDay = self::firstDay($this->scheduler->today())?->toDateString();

        return $recaps->whereNotNull('file')
            ->when($firstDay !== null, fn (Builder $q) => $q->whereHas('session', fn ($s) => $s->where('date', '>=', $firstDay)));
    }

    /** May this person play its video now? Not one that is past its last day, though the notes are still there. */
    public function canWatch(User $user, SessionRecap $recap): bool
    {
        return (self::enabled() || $user->isManager())
            && $this->withVideo($this->visibleTo($user))->whereKey($recap->id)->exists();
    }

    /** Has it a video to show on the pages of its class? */
    public function showsVideo(SessionRecap $recap): bool
    {
        return $recap->file !== null && self::enabled() && $this->kept($recap->session);
    }

    /** May this person add, change and delete the recap of this date? */
    public function manages(User $user, ClassSession $session): bool
    {
        return $user->isManager() || ($user->isTeacher() && $this->teachers->canSee($user, $session));
    }

    /** Can this date have a video now: it took place, has ended and is not too old to be kept. */
    public function open(ClassSession $session): bool
    {
        return self::enabled()
            && $session->status === SessionStatus::Scheduled
            && $session->ends_at->isPast()
            && $this->kept($session);
    }

    /** Can this date have notes now: it takes place and has started. */
    public function openForNotes(ClassSession $session): bool
    {
        return $session->status === SessionStatus::Scheduled && $session->starts_at->isPast();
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
