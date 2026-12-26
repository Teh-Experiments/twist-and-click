<?php

namespace App\Support\Engagement;

use App\Enums\SessionStatus;
use App\Models\Challenge;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\RecoveryUse;
use App\Models\SpotClaim;
use App\Support\Attendance\AttendanceCache;
use App\Support\Attendance\SessionRoster;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;

/**
 * How far a challenge has got: the classes danced by everyone in it (the
 * whole school, or one class) between its dates, counted like a student's
 * own history: a class held with no absence for someone on its list, an open
 * spot covered, and, school-wide, a recovery used. Each student also sees
 * their own part.
 */
class ChallengeProgress
{
    public function __construct(
        private readonly SessionRoster $roster,
        private readonly SessionScheduler $scheduler,
        private readonly AttendanceCache $cache,
    ) {}

    /** @return array{total: int, by_student: array<int, int>} */
    public function of(Challenge $challenge): array
    {
        return $this->cache->remember('challenge:'.$challenge->id, fn () => $this->count($challenge));
    }

    /** @return array{total: int, by_student: array<int, int>} */
    private function count(Challenge $challenge): array
    {
        $from = $challenge->starts_on->toDateString();
        $to = min($challenge->ends_on->toDateString(), $this->scheduler->today()->toDateString());
        $by = [];
        if ($from > $to) {
            return ['total' => 0, 'by_student' => $by];
        }

        $sessions = ClassSession::query()->where('status', SessionStatus::Scheduled->value)
            ->whereBetween('date', [$from, $to])->where('starts_at', '<=', CarbonImmutable::now())
            ->when($challenge->dance_class_id, fn ($q) => $q->where('dance_class_id', $challenge->dance_class_id))
            ->get();
        $spotDays = [];
        foreach ($this->roster->load($sessions) as $r) {
            foreach ($r->coming() as $id) {
                $by[$id] = ($by[$id] ?? 0) + 1;
            }
            foreach ($r->claims as $c) {
                $spotDays[$c->user_id.'-'.$r->session->date->toDateString()] = true;
            }
        }

        // A recovery has no class, so it only counts school-wide; one used on
        // the day of a covered spot is that spot, counted once.
        if ($challenge->dance_class_id === null) {
            RecoveryUse::query()->whereBetween('used_on', [$from, $to])->get()
                ->reject(fn (RecoveryUse $u) => isset($spotDays[$u->user_id.'-'.$u->used_on->toDateString()]))
                ->each(function (RecoveryUse $u) use (&$by) {
                    $by[$u->user_id] = ($by[$u->user_id] ?? 0) + 1;
                });
        }

        return ['total' => array_sum($by), 'by_student' => $by];
    }

    /**
     * The challenge as students and managers see it, with one student's part.
     *
     * @return array<string, mixed>
     */
    public function present(Challenge $challenge, ?int $studentId = null): array
    {
        $progress = $this->of($challenge);
        $today = $this->scheduler->today()->toDateString();

        return [
            'id' => $challenge->id,
            'title' => $challenge->title,
            'target' => $challenge->target,
            'starts_on' => $challenge->starts_on->toDateString(),
            'ends_on' => $challenge->ends_on->toDateString(),
            'class' => $challenge->danceClass ? [
                'id' => $challenge->danceClass->id,
                'name' => $challenge->danceClass->title(),
            ] : null,
            'total' => $progress['total'],
            'people' => count($progress['by_student']),
            'mine' => $studentId === null ? null : ($progress['by_student'][$studentId] ?? 0),
            'state' => match (true) {
                $today < $challenge->starts_on->toDateString() => 'upcoming',
                $today > $challenge->ends_on->toDateString() => 'ended',
                default => 'running',
            },
        ];
    }

    /** Is this student in the challenge: anyone for the school's, the class's own students or spot takers for a class's. */
    public function includes(Challenge $challenge, int $studentId): bool
    {
        if ($challenge->dance_class_id === null) {
            return true;
        }
        $from = $challenge->starts_on->toDateString();
        $to = $challenge->ends_on->toDateString();

        return Enrolment::query()->where('user_id', $studentId)->where('dance_class_id', $challenge->dance_class_id)
            ->whereHas('term', fn ($q) => $q->where('starts_on', '<=', $to)->where('ends_on', '>=', $from))->exists()
            || SpotClaim::query()->active()->where('user_id', $studentId)
                ->whereHas('session', fn ($q) => $q->where('dance_class_id', $challenge->dance_class_id)->whereBetween('date', [$from, $to]))->exists();
    }
}
