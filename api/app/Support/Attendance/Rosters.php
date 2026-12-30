<?php

namespace App\Support\Attendance;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SessionVisitor;
use App\Models\SpotClaim;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * Who is expected at each session: the students enrolled in its class for
 * its term on its date, with their absence notices, plus students from other
 * classes who took an open spot and visitors without an account. Students on a
 * pause that day are not expected: they are listed apart, under "paused".
 */
class Rosters
{
    public function __construct(private readonly Pauses $pauses) {}

    /**
     * @param  Collection<int, ClassSession>  $sessions
     * @return array<int, DateRoster> by session id
     */
    public function load(Collection $sessions, bool $withStudents = false): array
    {
        if ($sessions->isEmpty()) {
            return [];
        }

        $enrolments = Enrolment::query()
            ->when($withStudents, fn ($q) => $q->with('user:id,name,email,active'))
            ->whereIn('dance_class_id', $sessions->pluck('dance_class_id')->unique())
            ->whereIn('term_id', $sessions->pluck('term_id')->unique())
            ->get();
        $pauses = $this->pauses->of($enrolments->pluck('user_id'));
        $enrolments = $enrolments->groupBy(fn (Enrolment $e) => $e->dance_class_id.'-'.$e->term_id);

        $absences = Absence::query()
            ->whereIn('class_session_id', $sessions->pluck('id'))
            ->get()
            ->groupBy('class_session_id');

        $claims = SpotClaim::query()
            ->active()
            ->when($withStudents, fn ($q) => $q->with('user:id,name,email'))
            ->whereIn('class_session_id', $sessions->pluck('id'))
            ->orderBy('claimed_at')
            ->get()
            ->groupBy('class_session_id');

        $visitors = SessionVisitor::query()->whereIn('class_session_id', $sessions->pluck('id'))->orderBy('name')->get()->groupBy('class_session_id');

        $result = [];
        foreach ($sessions as $session) {
            $day = $session->date->toDateString();
            $students = $enrolments->get($session->dance_class_id.'-'.$session->term_id, collect())
                ->filter(fn (Enrolment $e) => $e->covers($session->date));
            [$paused, $expected] = $students->partition(fn (Enrolment $e) => Pauses::covers($pauses, $e->user_id, $day));
            $result[$session->id] = new DateRoster(
                $session,
                enrolments: $expected->values(),
                absences: $absences->get($session->id, collect())->keyBy('user_id'),
                // Someone who took a spot and joined the class later is in it once, as one of its students.
                claims: $claims->get($session->id, new EloquentCollection)->whereNotIn('user_id', $students->pluck('user_id'))->values(),
                paused: $paused->values(),
                visitors: $visitors->get($session->id, new EloquentCollection),
            );
        }

        return $result;
    }

    /** One date's, with the names of its people. */
    public function of(ClassSession $session): DateRoster
    {
        return $this->load(collect([$session]), withStudents: true)[$session->id];
    }

    /**
     * Whom to tell something about a date, with their account on: everyone who
     * would have come (the students in the class, also those who reported an
     * absence, so they know, and those who took an open spot in it), and those
     * who teach it that day.
     *
     * @return array{0: Collection<int, User>, 1: Collection<int, User>} students, teachers
     */
    public function toTell(ClassSession $session): array
    {
        $active = fn (Collection $ids) => User::query()->whereIn('id', $ids)->where('active', true)->with('pushDevices')->orderBy('name')->get();

        return [$active($this->of($session)->people()), $active($session->teachersThatDay()->pluck('id'))];
    }
}
