<?php

namespace App\Support\Attendance;

use App\Enums\SessionStatus;
use App\Http\Resources\SessionResource;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * The absence notice rules.
 *
 * The deadline of a session is its start minus the school's notice hours. A
 * notice before the deadline is in time and earns a recovery. A notice after
 * it is still recorded, so the roster stays right, but it is marked late. A
 * student can withdraw a notice only until the deadline. Whether a notice is
 * late is fixed when it is given, so changing the notice hours later only
 * affects new notices. What becomes of the recoveries is in Recoveries.
 */
class Absences
{
    public function noticeHours(): int
    {
        return Setting::loaded()->absence_notice_hours ?? 4;
    }

    public function deadline(ClassSession $session): CarbonImmutable
    {
        return $session->starts_at->subHours($this->noticeHours());
    }

    public function isPastDeadline(ClassSession $session): bool
    {
        return CarbonImmutable::now()->greaterThanOrEqualTo($this->deadline($session));
    }

    public function hasStarted(ClassSession $session): bool
    {
        return CarbonImmutable::now()->greaterThanOrEqualTo($session->starts_at);
    }

    /**
     * A student's notices, newest class first, each with whether they were on
     * a pause that day (then it counts for nothing). Not those for dates to
     * come of a class they have left: they are not expected there.
     *
     * @return Collection<int, Absence>
     */
    public function listed(User $student, ?int $limit = null): Collection
    {
        $pauses = app(Pauses::class)->of([$student->id]);

        return $student->absences()
            ->with(SessionResource::withSession())
            ->join('class_sessions', 'class_sessions.id', '=', 'absences.class_session_id')
            ->orderByDesc('class_sessions.starts_at')
            ->select('absences.*')
            ->limit($limit)
            ->get()->toBase()
            ->filter(fn (Absence $a) => $this->hasStarted($a->session) || $this->enrolmentFor($student, $a->session) !== null)
            ->each(fn (Absence $a) => $a->setAttribute('paused', Pauses::covers($pauses, $student->id, $a->session->date->toDateString())))
            ->values();
    }

    /** The student's enrolment that makes them expected at this session, if any. */
    public function enrolmentFor(User $student, ClassSession $session): ?Enrolment
    {
        return Enrolment::query()
            ->where('user_id', $student->id)
            ->where('dance_class_id', $session->dance_class_id)
            ->where('term_id', $session->term_id)
            ->covering($session->date)
            ->first();
    }

    /** Can the student still report this session themselves? */
    public function canReport(ClassSession $session): bool
    {
        return $session->status === SessionStatus::Scheduled && ! $this->hasStarted($session);
    }

    /** Can the student take this notice back themselves? */
    public function canWithdraw(Absence $absence, ClassSession $session): bool
    {
        return $this->keptBecause($absence, $session) === null;
    }

    /**
     * Why the student can't take the notice back themselves: the school
     * recorded it, the deadline has passed, or they have used the recovery it
     * gave. Null when they can.
     *
     * @return 'school'|'deadline'|'recovery'|null
     */
    public function keptBecause(Absence $absence, ClassSession $session): ?string
    {
        return match (true) {
            $absence->recorded_by !== null => 'school',
            $this->isPastDeadline($session) => 'deadline',
            app(Recoveries::class)->spent($absence) => 'recovery',
            default => null,
        };
    }

    /** The school's limit of absences per student and term, or null for none. */
    public function maxPerTerm(): ?int
    {
        $max = Setting::loaded()?->max_absences_per_term;

        return $max ? (int) $max : null;
    }

    /** How many absences the student has reported in a term, across all their classes. */
    public function countInTerm(User $student, int $termId): int
    {
        return $student->absences()->counting()
            ->whereHas('session', fn ($q) => $q->where('term_id', $termId))
            ->count();
    }

    /**
     * The school's absence limit as the student sees it for a term: the
     * maximum and how many they have used. Null when there is no limit.
     *
     * @return array{max: int, used: int, term_id: int, term: string}|null
     */
    public function limitFor(User $student, ?Term $term): ?array
    {
        $max = $this->maxPerTerm();
        if ($max === null || $term === null) {
            return null;
        }

        return ['max' => $max, 'used' => $this->countInTerm($student, $term->id), 'term_id' => $term->id, 'term' => $term->name];
    }

    /**
     * Record a notice. A student can only report a scheduled session that has
     * not started, and not more than the school's limit per term; a manager
     * or a teacher ($staff) can also record one afterwards, for the records,
     * and past the limit.
     */
    public function report(User $student, ClassSession $session, ?User $staff = null): Absence
    {
        abort_unless($student->active, 422, __('students.inactive'));
        abort_if($session->status !== SessionStatus::Scheduled, 422, __('absences.cancelled'));
        abort_if($staff === null && $this->hasStarted($session), 422, __('absences.started'));
        abort_if($this->enrolmentFor($student, $session) === null, 422, __('absences.not_enrolled'));
        abort_if(app(Pauses::class)->on($student->id, $session->date->toDateString()) !== null, 422, __('absences.paused'));

        // One notice at a time per student: ten sent at once must not all
        // count the allowance before any of them is saved.
        return DB::transaction(function () use ($student, $session, $staff) {
            User::lock($student->id);
            $max = $this->maxPerTerm();
            abort_if(
                $staff === null && $max !== null && $this->countInTerm($student, $session->term_id) >= $max,
                422,
                trans_choice('absences.limit_reached', (int) $max, ['max' => $max]),
            );

            try {
                return Absence::query()->create([
                    'user_id' => $student->id,
                    'class_session_id' => $session->id,
                    'noticed_at' => CarbonImmutable::now(),
                    'late' => $this->isPastDeadline($session),
                    'recorded_by' => $staff?->id,
                ]);
            } catch (UniqueConstraintViolationException) {
                abort(422, __('absences.already'));
            }
        }, attempts: 3);
    }

    /** Withdraw a notice. Students only until the deadline, and not once its recovery is used; the school at any time. */
    public function withdraw(Absence $absence, bool $bySchool = false): void
    {
        abort_if(! $bySchool && $this->isPastDeadline($absence->session), 422, __('absences.too_late_to_withdraw'));
        DB::transaction(function () use ($absence, $bySchool) {
            User::lock($absence->user_id);
            abort_if(! $bySchool && app(Recoveries::class)->spent($absence), 422, __('absences.recovery_used'));
            // They took a spot in another class at that hour: they can't be expected in both.
            $held = app(HeldSpots::class)->at($absence->user_id, $absence->session);
            abort_if($held !== null, 422, __('absences.has_spot', ['class' => $held?->danceClass->title()]));
            $absence->delete();
        }, attempts: 3);
    }
}
