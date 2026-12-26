<?php

namespace App\Support\Attendance;

use App\Http\Resources\SessionResource;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Partners\PartnerNotices;
use Illuminate\Support\Collection;

/**
 * Class dates as the student going to them sees them: their role and partner
 * that day, their absence notice, and what they can still do about it.
 */
class StudentSessions
{
    public function __construct(
        private readonly Absences $absences,
        private readonly PartnerNotices $partners,
        private readonly Pauses $pauses,
        private readonly Recoveries $recoveries,
    ) {}

    /**
     * @param  Collection<int, ClassSession>  $sessions  With danceClass and holiday loaded.
     * @param  Collection<int, Enrolment>  $enrolments  Theirs, in the classes and terms of these sessions.
     * @param  Collection<int, SpotClaim>|null  $claims  The open spots they took, by session id.
     * @return list<array<string, mixed>>
     */
    public function present(User $student, Collection $sessions, Collection $enrolments, ?Collection $claims = null): array
    {
        $claims ??= collect();
        // The role on a date: a student may change role mid-term.
        $roleOn = fn (ClassSession $s) => $enrolments->first(fn (Enrolment $e) => $e->includes($s))?->role?->value;

        $pauses = $this->pauses->of([$student->id]);
        $paused = fn (ClassSession $s) => ! $claims->has($s->id) && Pauses::covers($pauses, $student->id, $s->date->toDateString());

        $notices = Absence::query()
            ->where('user_id', $student->id)
            ->whereIn('class_session_id', $sessions->pluck('id'))
            ->get()
            ->each(fn (Absence $a) => $a->setRelation('user', $student))
            ->keyBy('class_session_id');

        $limit = $this->limit($student, $sessions);
        $limitReached = fn (ClassSession $s) => $limit !== null && ! $notices->has($s->id) && $limit['used']->get($s->term_id, 0) >= $limit['max'];

        $owed = $this->recoveries->owes($student);
        $partners = $this->partners->forStudent($student, $sessions->reject(fn (ClassSession $s) => $claims->has($s->id)));

        return $sessions->map(fn (ClassSession $s) => (new SessionResource($s))->resolve(request()) + [
            'my_role' => $roleOn($s) ?? $claims->get($s->id)?->role->value,
            'my_spot' => ($c = $claims->get($s->id)) ? ['id' => $c->id, 'role' => $c->role->value] : null,
            // Who they dance with in this class, if enrolled with a partner.
            'partner' => $partners[$s->id] ?? null,
            'deadline' => $this->absences->deadline($s)->toIso8601ZuluString(),
            // A spot taken in another class is given back, not reported as an absence.
            'can_report' => $this->absences->canReport($s) && ! $claims->has($s->id) && ! $limitReached($s) && ! $paused($s),
            // On a pause (an injury, a trip): not expected, nothing to report.
            'paused' => $paused($s),
            // The student has used every absence the school allows this term.
            'limit_reached' => $limitReached($s),
            'can_withdraw' => ($a = $notices->get($s->id)) ? $this->absences->canWithdraw($a, $s) : ! $this->absences->isPastDeadline($s),
            // A recovery used before it was earned: the next notice in time pays for it, and only the school can take it back.
            'recovery_owed' => $owed,
            'absence' => $a ? [
                'id' => $a->id,
                'late' => $a->late,
                'kept_because' => $this->absences->keptBecause($a, $s),
                'noticed_at' => $a->noticed_at->toIso8601ZuluString(),
            ] : null,
        ])->values()->all();
    }

    /**
     * The school's absence limit, with what the student has used in each term
     * of these sessions; null when there is none.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return array{max: int, used: Collection<int, int>}|null
     */
    public function limit(User $student, Collection $sessions): ?array
    {
        $max = $this->absences->maxPerTerm();

        return $max === null ? null : [
            'max' => $max,
            'used' => $sessions->pluck('term_id')->unique()->values()
                ->mapWithKeys(fn (int $t) => [$t => $this->absences->countInTerm($student, $t)]),
        ];
    }
}
