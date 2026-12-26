<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Http\Controllers\Controller;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\NoticeRemoval;
use App\Support\Schedule\TeacherAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * A teacher marks a student who did not come and gave no notice. It is saved
 * as a late absence recorded by the teacher: it earns no recovery and the
 * statistics count it like any other absence. Only once the class has
 * started, and only on dates the teacher sees. Before it starts, they can
 * record what a student told them ("I can't come next week"): a notice like
 * one the student gives, in time or late.
 */
class NoShowController extends Controller
{
    public function __construct(private readonly Absences $absences, private readonly TeacherAccess $access, private readonly NotComing $notComing) {}

    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $this->access->ensureCanSee($request->user(), $session);
        abort_if($session->status !== SessionStatus::Scheduled, 422, __('absences.cancelled'));
        abort_unless($this->absences->hasStarted($session), 422, __('absences.not_started'));

        return $this->record($request, $session);
    }

    /** A student told the teacher they can't come to a class that has not started. */
    public function notice(Request $request, ClassSession $session): JsonResponse
    {
        $this->access->ensureCanSee($request->user(), $session);
        abort_if($this->absences->hasStarted($session), 422, __('absences.started'));

        return $this->record($request, $session);
    }

    /**
     * Takes back a mistaken mark, or a notice this teacher recorded, before
     * the class. One the student gave stays: that is between them and the
     * school. When its recovery is already used or someone has taken the
     * place, only once the teacher confirms.
     */
    public function destroy(Request $request, Absence $absence, NoticeRemoval $removal): Response|JsonResponse
    {
        $request->validate(['confirm' => ['sometimes', 'boolean']]);
        $session = $absence->session;
        $this->access->ensureCanSee($request->user(), $session);
        $noShow = TeacherAccess::isNoShow($absence, $session);
        $theirs = $absence->recorded_by === $request->user()->id && ! $this->absences->hasStarted($session);
        abort_unless($noShow || $theirs, 422, __('absences.not_a_no_show'));
        if (! $request->boolean('confirm') && $question = $removal->question($absence)) {
            return response()->json(['message' => $question, 'confirm_required' => true], 409);
        }
        $this->notComing->withdraw($absence, bySchool: true);

        return response()->noContent();
    }

    private function record(Request $request, ClassSession $session): JsonResponse
    {
        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('role', Role::Student->value)],
        ]);

        $student = User::query()->findOrFail((int) $data['user_id']);
        $absence = $this->notComing->report($student, $session, $request->user());

        return response()->json(['data' => ['id' => $absence->id, 'late' => $absence->late]], 201);
    }
}
