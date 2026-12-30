<?php

namespace App\Http\Controllers\Student;

use App\Enums\SessionStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\AbsenceResource;
use App\Http\Resources\SessionResource;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Support\Attendance\Absences;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\Recoveries;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** A student's own absence notices. */
class AbsenceController extends Controller
{
    public function __construct(
        private readonly Absences $absences, private readonly Recoveries $recoveries,
        private readonly SessionScheduler $scheduler,
        private readonly NotComing $notComing,
    ) {}

    /**
     * All of the student's notices, newest session first, and the recoveries
     * earned. Not those for dates to come of a class they have left: they are
     * not expected there.
     *
     * @response array{
     *   data: list<AbsenceResource&array{session: SessionResource, deadline: string, can_withdraw: bool}>,
     *   notice_hours: int,
     *   absence_limit: array{max: int, used: int, term_id: int, term: string}|null,
     *   recoveries: int,
     *   recoveries_earned: int,
     *   recoveries_used: int,
     *   recoveries_expired: int,
     *   recovery_days: int|null,
     *   available_recoveries: list<array{
     *     absence_id: int,
     *     date: string,
     *     class: string,
     *     expires_on: string|null,
     *     expires_soon: bool
     *   }>,
     *   cancelled_recoveries: list<array{absence_id: int, date: string, class: string, holiday: string|null}>,
     *   recovery_uses: list<array{id: int, used_on: string, note: string|null}>
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $absences = $user->absences()
            ->with(['session.danceClass.discipline', 'session.danceClass.level', 'session.danceClass.room', 'session.holiday'])
            ->join('class_sessions', 'class_sessions.id', '=', 'absences.class_session_id')
            ->orderByDesc('class_sessions.starts_at')
            ->select('absences.*')
            ->get()
            ->filter(fn (Absence $a) => $this->absences->hasStarted($a->session) || $this->absences->enrolmentFor($user, $a->session) !== null)
            ->values();

        return response()->json([
            'data' => AbsenceResource::collection($absences),
            'notice_hours' => $this->absences->noticeHours(),
            'absence_limit' => $this->absences->limitFor($user, $this->scheduler->currentTerm()),
            ...$this->recoveries->summary($user),
        ]);
    }

    /**
     * "I can't attend": report an absence for one of the student's sessions.
     *
     * @response JsonResponse<array{data: AbsenceResource&array{session: SessionResource, deadline: string, can_withdraw: bool}}, 201>
     */
    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $absence = $this->notComing->report($request->user(), $session);

        return (new AbsenceResource($absence->load('session.danceClass.discipline', 'session.danceClass.level', 'session.danceClass.room')))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * "I'll be away": the same for several of their classes at once, all or none.
     *
     * @response JsonResponse<array{
     *   data: list<AbsenceResource&array{session: SessionResource, deadline: string, can_withdraw: bool}>,
     *   late: int
     * }, 201>
     */
    public function storeMany(Request $request): JsonResponse
    {
        $data = $request->validate([
            'session_ids' => ['required', 'array', 'min:1', 'max:60'],
            'session_ids.*' => ['integer', 'distinct'],
        ]);
        $sessions = ClassSession::query()->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room'])
            ->whereIn('id', $data['session_ids'])->orderBy('starts_at')->get()->toBase();
        // Their list was loaded before the school moved or cancelled a class.
        $same = $sessions->count() === count($data['session_ids']) && $sessions->every(fn (ClassSession $s) => $this->absences->canReport($s));
        // Or loaded before one began, which nobody changed.
        abort_if($sessions->contains(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled && $this->absences->hasStarted($s)), 422, __('absences.some_started'));
        abort_unless($same, 422, __('absences.dates_changed'));
        $absences = $this->notComing->reportAll($request->user(), $sessions);

        return response()->json([
            'data' => AbsenceResource::collection($absences),
            'late' => $absences->where('late', true)->count(),
        ], 201);
    }

    /** Withdraw the notice, which is only possible until the deadline. */
    public function destroy(Request $request, ClassSession $session): Response
    {
        $absence = Absence::query()
            ->where('user_id', $request->user()->id)
            ->where('class_session_id', $session->id)
            // One the school recorded (a no-show, say) is the school's to remove.
            ->whereNull('recorded_by')
            ->firstOrFail();
        $this->notComing->withdraw($absence);

        return response()->noContent();
    }
}
