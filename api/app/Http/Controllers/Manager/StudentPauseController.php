<?php

namespace App\Http\Controllers\Manager;

use App\Enums\NoticeGroup;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Mail\SpotsOnPause;
use App\Models\ClassSession;
use App\Models\StudentPause;
use App\Models\User;
use App\Support\Attendance\HeldSpots;
use App\Support\Attendance\SpotAlerts;
use App\Support\Partners\PauseNotices;
use App\Support\Push\Notices;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Pauses for a student who is injured or away for a while. On those dates
 * they are off their class lists (their spot opens) and nothing counts for
 * or against them: runs of weeks, the absence limit, attendance.
 */
class StudentPauseController extends Controller
{
    public function __construct(private readonly HeldSpots $held, private readonly SpotAlerts $alerts, private readonly Notices $notices) {}

    public function store(Request $request, User $student, PauseNotices $partners): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);
        $data = $this->validated($request);
        // One at a time per student: two saved at once would both find the dates free.
        $pause = DB::transaction(function () use ($request, $student, $data) {
            $student = $this->locked($student->id);
            $this->ensureNoOverlap($student->id, $data);

            return $student->pauses()->create($data + ['created_by' => $request->user()->id]);
        }, attempts: 3);
        $this->giveBackSpots($pause, $request->user());
        $partners->changed($student, null, $pause);

        return response()->json(['data' => $pause->toSummary()], 201);
    }

    public function update(Request $request, StudentPause $pause, PauseNotices $partners): JsonResponse
    {
        $data = $this->validated($request);
        $before = DB::transaction(function () use ($pause, $data) {
            $this->locked($pause->user_id);
            $this->ensureNoOverlap($pause->user_id, $data, $pause->id);
            $before = $pause->refresh()->replicate();
            $pause->update($data);

            return $before;
        }, attempts: 3);
        $this->giveBackSpots($pause, $request->user());
        $partners->changed($pause->user, $before, $pause);

        return response()->json(['data' => $pause->toSummary()]);
    }

    public function destroy(StudentPause $pause, PauseNotices $partners): Response
    {
        // Held and as it is now: another manager may have just changed its dates, or deleted it too.
        $pause = DB::transaction(function () use ($pause) {
            $this->locked($pause->user_id);
            $now = StudentPause::query()->findOrFail($pause->id);
            $now->delete();

            return $now;
        }, attempts: 3);
        $partners->changed($pause->user, $pause, null);

        return response()->noContent();
    }

    /** Held, and as they are now: their data may have just been deleted, and a reason would be written about nobody. */
    private function locked(int $id): User
    {
        $student = User::lock($id)->get($id);
        abort_unless($student?->hasRole(Role::Student) ?? false, 404);

        return $student;
    }

    /** Spots they had taken on those dates are free again, for whoever waits for one; the student hears which. */
    private function giveBackSpots(StudentPause $pause, User $manager): void
    {
        $sessions = $this->held->releasePaused($pause, $manager->id);
        $sessions->each(fn (ClassSession $s) => $this->alerts->soon($s));
        if ($sessions->isNotEmpty() && $pause->user->active) {
            $this->notices->tell($pause->user, new SpotsOnPause($sessions->map(fn (ClassSession $s) => $s->id)->values()->all()), NoticeGroup::Classes, 'pause_spots', $sessions->max('starts_at'));
        }
    }

    /** @return array{starts_on: string, ends_on: ?string, reason: ?string} */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'ends_on' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
            'reason' => ['nullable', 'string', 'max:200'],
        ]);

        return ['starts_on' => $data['starts_on'], 'ends_on' => $data['ends_on'] ?? null, 'reason' => $data['reason'] ?? null];
    }

    /**
     * Two pauses of one student never share a date.
     *
     * @param  array{starts_on: string, ends_on: ?string}  $data
     */
    private function ensureNoOverlap(int $userId, array $data, ?int $except = null): void
    {
        $overlaps = StudentPause::query()->where('user_id', $userId)
            ->when($except, fn ($q) => $q->whereKeyNot($except))
            ->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', $data['starts_on']))
            ->when($data['ends_on'], fn ($q) => $q->where('starts_on', '<=', $data['ends_on']))
            ->exists();
        abort_if($overlaps, 422, __('students.pause_overlaps'));
    }
}
