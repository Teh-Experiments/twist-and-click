<?php

namespace App\Support\Attendance;

use App\Enums\DanceRole;
use App\Enums\NoticeGroup;
use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Mail\CoveringForSchool;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * A manager fills the missing role of one date by hand, with someone they
 * spoke to. Unlike an open spot, it does not wait for the notice deadline,
 * works with open spots off or blocked, and any active student can do it:
 * level and role are advice, not a rule. Only who can't be there is refused:
 * on the class's list already, in another class at that time or on a pause.
 *
 * @phpstan-type Person array{id: int, name: string, phone: ?string, level: ?string, roles: list<string>, fit: string, reasons: list<string>}
 */
class HandCover
{
    public function __construct(
        private readonly SessionRoster $roster,
        private readonly Availability $availability,
        private readonly Notices $notices,
    ) {}

    /**
     * The role this date is short of and who could fill it, the best first:
     * "good" dance the style in that role at the class's level or above,
     * "other" don't, and "unavailable" can't be there. "reasons" says why.
     *
     * @return array{missing: array{role: string, count: int}|null, students: list<Person>}
     */
    public function options(ClassSession $session): array
    {
        $r = $this->roster->of($session);
        $missing = $this->missing($r);
        if ($missing === null) {
            return ['missing' => null, 'students' => []];
        }
        $people = User::query()->where('role', Role::Student)->where('active', true)
            ->whereNotIn('id', $this->listed($r))->orderBy('name')->get(['id', 'name', 'phone']);
        $unavailable = $this->availability->unavailable($session, $people->pluck('id')->all());
        $danced = $this->danced($session);

        $students = $people->map(function (User $u) use ($session, $missing, $unavailable, $danced) {
            $mine = $danced->get($u->id, collect());
            $now = $mine->filter(fn (Enrolment $e) => $e->term_id === $session->term_id && $e->covers($session->date));
            // What they dance today; without any, what they danced before.
            $counted = $now->isEmpty() ? $mine : $now;
            $level = $counted->map(fn (Enrolment $e) => $e->danceClass->level)->sortByDesc('position')->first();
            $roles = $counted->flatMap(fn (Enrolment $e) => $e->role === DanceRole::Both
                ? [DanceRole::Leader->value, DanceRole::Follower->value] : [$e->role?->value])->filter()->unique()->sort()->values()->all();
            $reasons = array_keys(array_filter([
                'new_style' => $level === null,
                'not_now' => $level !== null && $now->isEmpty(),
                'lower_level' => $level !== null && $level->position < $session->danceClass->level->position,
                'other_role' => $level !== null && ! in_array($missing['role'], $roles, true),
            ]));

            return [
                'id' => $u->id,
                'name' => $u->name,
                'phone' => $u->phone,
                'level' => $level?->name,
                'roles' => $roles,
                'fit' => isset($unavailable[$u->id]) ? 'unavailable' : ($reasons === [] ? 'good' : 'other'),
                'reasons' => isset($unavailable[$u->id]) ? [$unavailable[$u->id]] : $reasons,
            ];
        });
        $order = ['good' => 0, 'other' => 1, 'unavailable' => 2];

        return ['missing' => $missing, 'students' => $students->sortBy(fn (array $s) => [$order[$s['fit']], count($s['reasons'])])->values()->all()];
    }

    /**
     * Puts the student in the missing role. The session row is locked, like
     * when students take a spot, so a place is never filled twice.
     */
    public function add(ClassSession $session, User $student, User $manager): SpotClaim
    {
        return DB::transaction(function () use ($session, $student, $manager) {
            // As they are now: another manager may have just deactivated them.
            $student = User::lock($student->id)[$student->id] ?? $student;
            abort_unless($student->role === Role::Student && $student->active, 422, __('spots.hand_inactive'));
            $session = ClassSession::query()->lockForUpdate()->findOrFail($session->id);
            abort_if($session->status === SessionStatus::Cancelled, 422, __('spots.hand_cancelled'));
            $session->load(['danceClass.discipline', 'danceClass.level']);
            $r = $this->roster->of($session);
            abort_if($this->listed($r)->contains($student->id), 422, __('spots.hand_listed', ['name' => $student->name]));
            $missing = $this->missing($r);
            abort_if($missing === null, 422, __('spots.hand_none_missing'));
            $why = $this->availability->unavailable($session, [$student->id])[$student->id] ?? null;
            abort_if($why !== null, 422, __('spots.hand_'.$why, ['name' => $student->name]));

            return SpotClaim::query()->updateOrCreate(
                ['user_id' => $student->id, 'class_session_id' => $session->id],
                ['role' => $missing['role'], 'claimed_at' => CarbonImmutable::now(), 'released_at' => null, 'released_by' => null, 'added_by' => $manager->id],
            );
        }, attempts: 3);
    }

    /**
     * Tells the student that the school counts on them.
     *
     * @return array{sent: int, mail_configured: bool}
     */
    public function notify(ClassSession $session, User $student, SpotClaim $claim): array
    {
        // Pointless once the class has started.
        $told = $this->notices->tell($student, new CoveringForSchool($session, $claim->role->value), NoticeGroup::Classes, 'covering', $session->starts_at);

        return ['sent' => (int) Notices::leaves($told), 'mail_configured' => SchoolMail::configured()];
    }

    /**
     * The role this date is short of, while it can still be filled.
     *
     * @return array{role: string, count: int}|null
     */
    private function missing(DateRoster $roster): ?array
    {
        $session = $roster->session;

        return $session->status === SessionStatus::Scheduled && $session->ends_at->isFuture() ? $roster->counts()->missing : null;
    }

    /**
     * Everyone on the date's list: enrolled (coming or not), on a pause, or covering.
     *
     * @return Collection<int, int>
     */
    private function listed(DateRoster $roster): Collection
    {
        return $roster->people()->concat($roster->paused->pluck('user_id'));
    }

    /**
     * What everyone has danced in this class's style up to that day.
     *
     * @return Collection<int, Collection<int, Enrolment>> by student id
     */
    private function danced(ClassSession $session): Collection
    {
        return Enrolment::query()->with('danceClass.level')
            ->whereHas('danceClass', fn ($q) => $q->where('discipline_id', $session->danceClass->discipline_id))
            ->whereHas('term', fn ($q) => $q->where('starts_on', '<=', $session->date->toDateString()))
            ->get()->toBase()->groupBy('user_id');
    }
}
