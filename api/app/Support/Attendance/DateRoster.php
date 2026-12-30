<?php

namespace App\Support\Attendance;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SessionVisitor;
use App\Models\SpotClaim;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/** Who is expected at one class date, who said they can't come, who covers an open spot and who visits (see Rosters). */
final readonly class DateRoster
{
    /**
     * @param  Collection<int, Enrolment>  $enrolments
     * @param  Collection<int, Absence>  $absences  by user id
     * @param  EloquentCollection<int, SpotClaim>  $claims  the first to take a spot first
     * @param  Collection<int, Enrolment>  $paused  on a pause that day: not expected
     * @param  EloquentCollection<int, SessionVisitor>  $visitors  without an account, for this date only
     */
    public function __construct(
        public ClassSession $session,
        public Collection $enrolments,
        public Collection $absences,
        public EloquentCollection $claims,
        public Collection $paused,
        public EloquentCollection $visitors,
    ) {}

    public function isAbsent(int $userId): bool
    {
        return $this->absences->has($userId);
    }

    /**
     * Everyone with an account the date is about, also those who said they can't come.
     *
     * @return Collection<int, int> user ids
     */
    public function people(): Collection
    {
        return collect([...$this->enrolments->pluck('user_id'), ...$this->claims->pluck('user_id')])->unique()->values();
    }

    /** @return Collection<int, int> user ids */
    public function coming(): Collection
    {
        return $this->people()->reject(fn (int $userId) => $this->isAbsent($userId))->values();
    }

    /**
     * How many of each role, and how many of which are missing for the class
     * to be balanced, if it has partner roles. Needs the class's discipline.
     */
    public function counts(): RosterCounts
    {
        [$away, $here] = $this->enrolments->partition(fn (Enrolment $e) => $this->isAbsent($e->user_id));
        $absent = RoleCount::of($away->map(fn (Enrolment $e) => $e->role));
        $staying = RoleCount::of($here->map(fn (Enrolment $e) => $e->role));
        $claimed = RoleCount::of($this->claims->toBase()->map(fn (SpotClaim $c) => $c->role));
        $added = RoleCount::of($this->claims->toBase()->whereNotNull('added_by')->map(fn (SpotClaim $c) => $c->role));
        $visiting = RoleCount::of($this->visitors->toBase()->map(fn (SessionVisitor $v) => $v->role));
        $coming = $staying->plus($claimed)->plus($visiting);
        $partnered = $this->session->danceClass->discipline->partnered;

        return new RosterCounts(
            enrolled: $staying->plus($absent),
            absent: $absent,
            late: $away->filter(fn (Enrolment $e) => (bool) $this->absences->get($e->user_id)?->late)->count(),
            claimed: $claimed,
            visitors: $visiting->total,
            coming: $coming,
            missing: $partnered ? $coming->missing() : null,
            missingAtFirst: $partnered ? $staying->plus($added)->plus($visiting)->missing() : null,
        );
    }

    /**
     * Open spots the date offered: those taken plus those still missing when
     * the class began. With open spots off for the school, the class or the
     * date, or fewer missing than the school offers spots from, only those a
     * manager filled by hand; none without partner roles.
     *
     * @param  int|null  $from  how many must be missing (OpenSpots::from), null with open spots off
     */
    public function spotsOffered(RosterCounts $counts, ?int $from): int
    {
        $class = $this->session->danceClass;
        if (! $class->discipline->partnered) {
            return 0;
        }
        $open = $from !== null && $counts->missingFrom($from) && ! $this->session->open_spots_blocked && ! $class->open_spots_blocked;

        return $counts->claimed->total + ($open ? $counts->missing['count'] ?? 0 : 0);
    }
}
