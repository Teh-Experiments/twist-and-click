<?php

namespace App\Support\Attendance;

use App\Enums\DanceRole;
use App\Enums\SessionStatus;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\StudentPause;
use App\Models\User;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Open spots in unbalanced partnered sessions.
 *
 * Once a session's absence deadline has passed and until it starts, if fewer
 * leaders than followers are coming (or the other way round), after students
 * with both roles fill the gap, the difference opens as spots in the short
 * role, if it is as many as the school asks for (one, unless it says more).
 *
 * A student can take one when they are enrolled this term in the same
 * discipline at the same level or higher, hold that role there, are not in
 * that class, are not on a pause and have nothing else at that time (unless
 * they reported an absence for it). First come, first served; a claim is never
 * removed when the counts change later.
 */
class OpenSpots
{
    public function __construct(
        private readonly Absences $absences,
        private readonly Rosters $rosters,
        private readonly Availability $availability,
    ) {}

    public function enabled(): bool
    {
        return (bool) (Setting::loaded()->open_spots_enabled ?? true);
    }

    /** How many must be missing for the spots to be offered; null when the school has them off. */
    public function from(): ?int
    {
        return $this->enabled() ? Setting::loaded()->open_spots_from ?? 1 : null;
    }

    /** Is this session in the window where spots can be offered at all? */
    public function canOpen(ClassSession $session): bool
    {
        $class = $session->danceClass;

        return $class->discipline->partnered
            && $session->status === SessionStatus::Scheduled
            && ! $session->open_spots_blocked
            && ! $class->open_spots_blocked
            && $this->absences->isPastDeadline($session)
            && ! $this->absences->hasStarted($session)
            && $this->enabled();
    }

    /**
     * The spots open right now, from the session's counts.
     *
     * @return array{role: string, count: int}|null
     */
    public function open(ClassSession $session, RosterCounts $counts): ?array
    {
        $from = $this->from();

        return $from !== null && $counts->missingFrom($from) && $this->canOpen($session) ? $counts->missing : null;
    }

    /**
     * The dates so near that their spots could be open, if there are any: see canOpen().
     *
     * @return Builder<ClassSession>
     */
    public function soon(): Builder
    {
        $now = CarbonImmutable::now();

        return ClassSession::query()->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '>', $now)
            ->where('starts_at', '<=', $now->addHours($this->absences->noticeHours()));
    }

    /**
     * Sessions with spots open now that this student could take, soonest first.
     *
     * @return Collection<int, array{session: ClassSession, open: array{role: string, count: int}}>
     */
    public function availableFor(User $student): Collection
    {
        if (! $this->enabled()) {
            return collect();
        }
        $sessions = $this->soon()
            ->with(SessionResource::WITH)
            ->orderBy('starts_at')
            ->get()
            ->filter(fn (ClassSession $s) => $this->canOpen($s));

        $rosters = $this->rosters->load($sessions);

        return $sessions
            ->map(function (ClassSession $s) use ($rosters, $student) {
                $r = $rosters[$s->id];
                $open = $this->open($s, $r->counts());
                if (! $open || $r->claims->contains('user_id', $student->id)) {
                    return null;
                }

                return $this->refusal($student, $s, $open['role']) === null ? ['session' => $s, 'open' => $open] : null;
            })
            ->filter()
            ->values();
    }

    /** The pause that keeps spots from the student now: one on a day whose spots can be open. */
    public function pauseNow(User $student): ?StudentPause
    {
        $timezone = app(SchoolClock::class)->timezone();
        $day = fn (CarbonImmutable $at) => $at->setTimezone($timezone)->toDateString();
        $now = CarbonImmutable::now();

        return $student->pauses()->where('starts_on', '<=', $day($now->addHours($this->absences->noticeHours())))
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', $day($now)))
            ->orderBy('starts_on')->first();
    }

    /**
     * Why the student may not take this role in this session, as a
     * translation key, or null when they may.
     */
    public function refusal(User $student, ClassSession $session, string $role): ?string
    {
        return $this->refusals([$student->id], $session, $role)[$student->id];
    }

    /**
     * refusal() for many students, with the same few queries however many there are.
     *
     * @param  array<int>  $ids
     * @return array<int, string|null> by student id
     */
    public function refusals(array $ids, ClassSession $session, string $role): array
    {
        $enrolled = Enrolment::query()
            ->with('danceClass.level')
            ->whereIn('user_id', $ids)
            ->where('term_id', $session->term_id)
            ->covering($session->date)
            ->get()->groupBy('user_id');
        $unavailable = $this->availability->unavailable($session, $ids);

        $why = [];
        foreach ($ids as $id) {
            $why[$id] = $this->notSuited($enrolled->get($id, collect()), $session->danceClass, $role)
                ?? match ($unavailable[$id] ?? null) {
                    'paused' => 'spots.paused',
                    'busy' => 'spots.time_clash',
                    null => null,
                };
        }

        return $why;
    }

    /** @param  Collection<int, Enrolment>  $mine  the student's, on that date */
    private function notSuited(Collection $mine, DanceClass $class, string $role): ?string
    {
        if ($mine->contains('dance_class_id', $class->id)) {
            return 'spots.own_class';
        }

        $qualifying = $mine->filter(fn (Enrolment $e) => $e->danceClass->discipline_id === $class->discipline_id
            && $e->danceClass->level->position >= $class->level->position);
        if ($qualifying->isEmpty()) {
            return 'spots.not_eligible';
        }

        $roles = $qualifying->flatMap(fn (Enrolment $e) => $e->role === DanceRole::Both
            ? [DanceRole::Leader->value, DanceRole::Follower->value]
            : [$e->role?->value]);

        return $roles->contains($role) ? null : 'spots.wrong_role';
    }

    /**
     * Take a spot. The session row is locked while the counts are checked and
     * the claim saved, so two students cannot both take the last spot.
     */
    public function claim(User $student, ClassSession $session): SpotClaim
    {
        return DB::transaction(function () use ($student, $session) {
            // The student first: two spots at the same hour, or a spot and an enrolment, wait for each other.
            User::lock($student->id);
            $session = ClassSession::query()->lockForUpdate()->findOrFail($session->id);
            $session->load(['danceClass.discipline', 'danceClass.level']);

            abort_unless($this->canOpen($session), 422, __('spots.none_open'));
            $r = $this->rosters->of($session);
            abort_if($r->claims->contains('user_id', $student->id), 422, __('spots.already'));
            $open = $this->open($session, $r->counts());
            abort_if($open === null, 422, __('spots.none_open'));

            $refusal = $this->refusal($student, $session, $open['role']);
            abort_if($refusal !== null, 422, __($refusal, ['role' => __('spots.roles.'.$open['role'])]));

            return SpotClaim::query()->updateOrCreate(
                ['user_id' => $student->id, 'class_session_id' => $session->id],
                ['role' => $open['role'], 'claimed_at' => CarbonImmutable::now(), 'released_at' => null, 'released_by' => null, 'added_by' => null],
            );
        }, attempts: 3);
    }

    /**
     * Give a spot back. Students can until the class starts; managers at any
     * time. The spot is held and looked at again, so two taps, or the student
     * and a manager at once, give it back only once: the second one finds it gone.
     */
    public function release(SpotClaim $claim, ?User $manager = null): void
    {
        abort_if($manager === null && $this->absences->hasStarted($claim->session), 422, __('spots.started'));
        DB::transaction(function () use ($claim, $manager) {
            $held = SpotClaim::query()->active()->lockForUpdate()->findOrFail($claim->id);
            $held->update(['released_at' => CarbonImmutable::now(), 'released_by' => $manager?->id]);
        }, attempts: 3);
    }
}
