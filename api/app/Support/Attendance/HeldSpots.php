<?php

namespace App\Support\Attendance;

use App\Enums\NoticeGroup;
use App\Enums\SessionStatus;
use App\Mail\SpotFreed;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\StudentPause;
use App\Models\User;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Open spots a student holds and can no longer use: they join the class
 * itself, start a pause or are deactivated. Those of classes that have not
 * started are given back; the ones already danced stay in the records.
 */
class HeldSpots
{
    public function __construct(private readonly SessionRoster $roster, private readonly Availability $availability, private readonly Notices $notices) {}

    /**
     * @param  ?int  $by  the manager whose change it was
     * @param  ?Closure(Builder<ClassSession>): mixed  $only  narrows which dates
     * @return Collection<int, ClassSession> the dates that lose the student
     */
    public function release(int $userId, ?int $by = null, ?Closure $only = null): Collection
    {
        $now = CarbonImmutable::now();
        $claims = SpotClaim::query()->active()->with('session')
            ->where('user_id', $userId)
            ->whereHas('session', fn ($q) => $q->where('starts_at', '>', $now)->when($only, $only))
            ->get();
        SpotClaim::query()->whereKey($claims->modelKeys())->update(['released_at' => $now, 'released_by' => $by]);

        return $claims->toBase()->map(fn (SpotClaim $c) => $c->session)->values();
    }

    /** The class of another spot they hold at the same time as this one; null for none. */
    public function at(int $userId, ClassSession $session): ?ClassSession
    {
        return SpotClaim::query()->active()->where('user_id', $userId)
            ->whereHas('session', fn ($q) => $q->whereKeyNot($session->id)->where('status', SessionStatus::Scheduled)
                ->where('starts_at', '<', $session->ends_at)->where('ends_at', '>', $session->starts_at))
            ->with('session.danceClass.discipline', 'session.danceClass.level')->first()?->session;
    }

    /**
     * A spot they hold in another class at the hour of this one, on a date to
     * come they would be expected at both: not one they have given notice for.
     */
    public function clashing(int $userId, DanceClass $class, CarbonImmutable $from, CarbonImmutable $to): ?ClassSession
    {
        $claims = SpotClaim::query()->active()->where('user_id', $userId)
            ->whereHas('session', fn ($q) => $q->where('starts_at', '>', CarbonImmutable::now())->where('status', SessionStatus::Scheduled)
                ->where('dance_class_id', '!=', $class->id)
                ->whereBetween('date', [$from->toDateString(), $to->toDateString()]))
            ->with('session.danceClass.discipline', 'session.danceClass.level')->get();

        return $claims->first(fn (SpotClaim $claim) => ClassSession::query()
            ->where('dance_class_id', $class->id)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '<', $claim->session->ends_at)->where('ends_at', '>', $claim->session->starts_at)
            ->whereDoesntHave('absences', fn ($q) => $q->where('user_id', $userId))
            ->exists())?->session;
    }

    /**
     * These dates take place after all, or at another hour. Whoever is in the
     * class and holds a spot in another one at that hour gives it back: they
     * can't be at both. Someone who only covers here, and is expected
     * somewhere else at that hour, gives this one back. Each is told that the
     * spot is no longer theirs.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return int how many of its students gave back a spot in another class
     */
    public function releaseClashes(Collection $sessions, ?int $by): int
    {
        $freed = 0;
        // As they are now: a holiday that goes has just put them back on.
        $toCome = ClassSession::query()->whereKey($sessions->pluck('id'))
            ->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())->get();
        // All of them first, by id, as whoever renews a term does; then their spots as they are.
        User::lock(...collect($this->roster->load($toCome))->flatMap(fn (DateRoster $date) => $date->people())->unique()->values()->all());
        foreach ($this->roster->load($toCome) as $date) {
            [$covering, $students] = $date->coming()->partition(fn (int $id) => $date->claims->contains('user_id', $id));
            $elsewhere = array_keys($this->availability->unavailable($date->session, $covering->values()->all()), 'busy', true);
            foreach ($elsewhere as $id) {
                $this->release($id, $by, fn (Builder $q) => $q->whereKey($date->session->id));
                $this->tell($id, $date->session);
            }
            $claims = SpotClaim::query()->active()->whereIn('user_id', $students)
                ->whereHas('session', fn ($q) => $q->whereKeyNot($date->session->id)->where('status', SessionStatus::Scheduled)
                    ->where('starts_at', '<', $date->session->ends_at)->where('ends_at', '>', $date->session->starts_at));
            $given = $claims->with('session')->get();
            $freed += $given->unique('user_id')->count();
            SpotClaim::query()->whereKey($given->modelKeys())->update(['released_at' => CarbonImmutable::now(), 'released_by' => $by]);
            $given->each(fn (SpotClaim $c) => $this->tell($c->user_id, $c->session));
        }

        return $freed;
    }

    /** The spot they had in this class went to another one of theirs. */
    private function tell(int $userId, ClassSession $session): void
    {
        $student = User::query()->with('pushDevices')->find($userId);
        if ($student?->active) {
            // Pointless once the class has started.
            $this->notices->tell($student, new SpotFreed($session, busy: true), NoticeGroup::Classes, 'spot_freed', $session->starts_at);
        }
    }

    /** In the class themselves now: a spot they had taken there would count them twice. */
    public function releaseEnrolled(Enrolment $enrolment): void
    {
        $this->release($enrolment->user_id, only: fn (Builder $q) => $q
            ->where('dance_class_id', $enrolment->dance_class_id)
            ->where('term_id', $enrolment->term_id)
            ->whereBetween('date', [$enrolment->firstDay()->toDateString(), $enrolment->lastDay()->toDateString()]));
    }

    /**
     * Away on a pause: the spots they had taken on its dates open again.
     *
     * @return Collection<int, ClassSession>
     */
    public function releasePaused(StudentPause $pause, ?int $by): Collection
    {
        return $this->release($pause->user_id, $by, fn (Builder $q) => $q
            ->where('date', '>=', $pause->starts_on->toDateString())
            ->when($pause->ends_on, fn (Builder $w) => $w->where('date', '<=', $pause->ends_on?->toDateString())));
    }
}
