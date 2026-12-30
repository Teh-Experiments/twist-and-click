<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\AbsenceResource;
use App\Http\Resources\SessionResource;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\RecoveryUse;
use App\Models\User;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\NoticeRemoval;
use App\Support\Attendance\Recoveries;
use App\Support\Mail\SchoolMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** Managers record notices given by phone or in person, remove them, and see a student's history. */
class AbsenceController extends Controller
{
    public function __construct(private readonly NotComing $notComing, private readonly Recoveries $recoveries) {}

    /**
     * @response JsonResponse<array{data: AbsenceResource}, 201>
     */
    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $data = $request->validate([
            'user_id' => ['required', Rule::exists('users', 'id')->where('role', Role::Student->value)],
        ]);
        $student = User::query()->findOrFail((int) $data['user_id']);
        $absence = $this->notComing->report($student, $session, $request->user());

        return (new AbsenceResource($absence))->response()->setStatusCode(201);
    }

    /**
     * Takes a notice away, whoever gave it. When its recovery is already used
     * or someone has taken the place, only once the manager confirms.
     */
    public function destroy(Request $request, Absence $absence, NoticeRemoval $removal): Response|JsonResponse
    {
        $request->validate(['confirm' => ['sometimes', 'boolean']]);
        if (! $request->boolean('confirm') && $question = $removal->question($absence)) {
            return response()->json(['message' => $question, 'confirm_required' => true], 409);
        }
        $this->notComing->withdraw($absence, bySchool: true);

        return response()->noContent();
    }

    /**
     * A student's notices, newest session first, with the recoveries earned.
     *
     * @response array{
     *   data: list<AbsenceResource&array{session: SessionResource, deadline: string, can_withdraw: bool}>,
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
    public function forStudent(Request $request, User $student): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);
        $absences = $student->absences()
            ->with(['session.danceClass.discipline', 'session.danceClass.level', 'session.danceClass.room', 'session.holiday'])
            ->join('class_sessions', 'class_sessions.id', '=', 'absences.class_session_id')
            ->orderByDesc('class_sessions.starts_at')
            ->select('absences.*')
            ->limit(200)
            ->get();

        return response()->json([
            'data' => AbsenceResource::collection($absences),
            ...$this->recoveries->summary($student),
        ]);
    }

    /** Mark one of the student's recoveries as used, e.g. after they came to another class. */
    public function useRecovery(Request $request, User $student): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);
        $data = $request->validate([
            // A slip in the year would use up the recovery on a day nobody will ever see.
            'used_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:'.$this->recoveries->lastDay()],
            'note' => ['nullable', 'string', 'max:200'],
        ], ['used_on.before_or_equal' => __('absences.recovery_day', ['date' => SchoolMail::day($this->recoveries->lastDay(), null, 'D MMMM YYYY')])]);
        $this->recoveries->use($student, $data['used_on'], $data['note'] ?? null, $request->user());

        return response()->json($this->recoveries->summary($student), 201);
    }

    public function undoRecovery(RecoveryUse $use): JsonResponse
    {
        $use->delete();

        return response()->json($this->recoveries->summary($use->user));
    }
}
