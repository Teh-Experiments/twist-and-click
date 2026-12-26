<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\EnrolmentResource;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\SpotClaim;
use App\Rules\ShortRange;
use App\Support\Attendance\Absences;
use App\Support\Attendance\StudentSessions;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A student's own classes and calendar. */
class CalendarController extends Controller
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly Absences $absences,
        private readonly Couples $couples,
        private readonly StudentSessions $sessions,
    ) {}

    /**
     * Sessions of the classes the student is enrolled in, plus the holidays, between two dates.
     *
     * @response array{
     *   data: list<SessionResource&array{
     *     my_role: 'leader'|'follower'|'both'|null,
     *     my_spot: array{id: int, role: 'leader'|'follower'}|null,
     *     partner: array{name: string, coming: bool|null}|null,
     *     deadline: string,
     *     can_report: bool,
     *     paused: bool,
     *     limit_reached: bool,
     *     recovery_owed: bool,
     *     can_withdraw: bool,
     *     absence: array{id: int, late: bool, kept_because: 'school'|'deadline'|'recovery'|null, noticed_at: string}|null
     *   }>,
     *   absence_limit: array{max: int, used: array<string, int>}|null,
     *   holidays: list<array{id: int, name: string, starts_on: string, ends_on: string}>,
     *   timezone: string,
     *   notice_hours: int
     * }
     */
    public function sessions(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', new ShortRange],
        ]);

        $enrolments = Enrolment::query()->where('user_id', $request->user()->id)->get();
        $claims = SpotClaim::query()->active()->where('user_id', $request->user()->id)->get()->keyBy('class_session_id');

        $sessions = ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])
            ->whereBetween('date', [$data['from'], $data['to']])
            // Plus the open spots the student took in other classes.
            ->ofEnrolments($enrolments, also: $claims->keys())
            ->orderBy('starts_at')
            ->get();

        $holidays = Holiday::query()
            ->where('starts_on', '<=', $data['to'])
            ->where('ends_on', '>=', $data['from'])
            ->orderBy('starts_on')
            ->get();

        return response()->json([
            'data' => $this->sessions->present($request->user(), $sessions, $enrolments, $claims),
            'absence_limit' => $this->sessions->limit($request->user(), $sessions),
            'holidays' => $holidays,
            'timezone' => $this->scheduler->timezone(),
            'notice_hours' => $this->absences->noticeHours(),
        ]);
    }

    /** The student's enrolments in the current and future terms that have not ended, with their partner in each. */
    public function classes(Request $request): JsonResponse
    {
        $today = $this->scheduler->today()->toDateString();

        $enrolments = Enrolment::query()
            ->with(['term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room'])
            ->where('user_id', $request->user()->id)
            ->notEndedBy($today)
            ->whereHas('term', fn ($q) => $q->where('ends_on', '>=', $today))
            ->get()
            ->sortBy(fn (Enrolment $e) => [$e->term->starts_on->toDateString(), $e->danceClass->weekday, $e->danceClass->starts_at])
            ->values();

        return response()->json(['data' => EnrolmentResource::collection($this->couples->attach($enrolments))]);
    }
}
