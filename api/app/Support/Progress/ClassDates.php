<?php

namespace App\Support\Progress;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\User;
use App\Support\Attendance\Pauses;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** The dates of a student's classes, and what became of each: danced, missed, cancelled or still ahead. */
class ClassDates
{
    public function __construct(private readonly Pauses $pauses) {}

    /**
     * Every date of these enrolments, cancelled ones too, by class and term.
     *
     * @param  Collection<int, Enrolment>  $enrolments
     * @return Collection<int|string, Collection<int, ClassSession>>
     */
    public function all(Collection $enrolments): Collection
    {
        if ($enrolments->isEmpty()) {
            return collect();
        }

        return ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])
            ->ofEnrolments($enrolments)
            ->orderBy('starts_at')
            ->get()->toBase()
            ->groupBy(fn (ClassSession $s) => self::key($s));
    }

    /**
     * The next date that is held and has not ended.
     *
     * @param  Collection<int, ClassSession>  $sessions
     */
    public function next(Collection $sessions): ?ClassSession
    {
        return $sessions->first(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled && $s->ends_at->greaterThan(CarbonImmutable::now()));
    }

    /**
     * What became of each class held, by session id; dates on a pause have none.
     *
     * @return Collection<int, string>
     */
    public function outcomes(StudentHistory $history): Collection
    {
        return $history->classes()->mapWithKeys(fn (HistoryEntry $e) => [$e->session->id => $e->outcome]);
    }

    /**
     * The dates they are not expected at: a notice given, or on a pause.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return Collection<int, bool> by session id
     */
    public function away(User $student, Collection $sessions): Collection
    {
        $notices = Absence::query()->where('user_id', $student->id)
            ->whereIn('class_session_id', $sessions->pluck('id'))->pluck('class_session_id')->flip();
        $pauses = $this->pauses->of([$student->id]);

        return $sessions->mapWithKeys(fn (ClassSession $s) => [
            $s->id => $notices->has($s->id) || Pauses::covers($pauses, $student->id, $s->date->toDateString()),
        ]);
    }

    /**
     * A date at a glance: "cancelled", how it went once held, "ahead", or
     * "away" when they are not expected (on a pause, or a notice given for one ahead).
     *
     * @param  Collection<int, string>  $outcomes
     * @param  Collection<int, bool>  $away
     */
    public function state(ClassSession $session, Collection $outcomes, Collection $away): string
    {
        return match (true) {
            $session->status === SessionStatus::Cancelled => 'cancelled',
            $outcomes->has($session->id) => $outcomes->get($session->id),
            $away->get($session->id, false) => 'away',
            default => 'ahead',
        };
    }

    /** Identifies a class in one term. */
    public static function key(Enrolment|ClassSession $of): string
    {
        return $of->dance_class_id.'-'.$of->term_id;
    }
}
