<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Support\Attendance\HeldSpots;
use App\Support\Schedule\DateChanges;
use App\Support\Schedule\Timetable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Another time or room for one date of a weekly class. */
class SessionTimesController extends Controller
{
    /**
     * With "notify", the students expected that day and the teachers are told
     * by email, with an optional note. Students of the class with a spot in
     * another one at the new hour give it back ("spots_freed" says how many).
     */
    public function update(Request $request, ClassSession $session, DateChanges $changes, HeldSpots $held): JsonResponse
    {
        $data = $request->validate([
            'starts_at' => ['required', 'date_format:H:i'],
            'duration_minutes' => ['required', 'integer', 'between:15,480'],
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
            'notify' => ['sometimes', 'boolean'],
        ]);
        [$session, $emails, $freed] = Timetable::change(function () use ($request, $session, $changes, $held, $data) {
            $session = ClassSession::query()
                ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])->findOrFail($session->id);
            $before = $changes->times($session);
            $changed = $changes->change($session, [
                'starts_at' => $data['starts_at'], 'duration_minutes' => (int) $data['duration_minutes'], 'room_id' => (int) $data['room_id'],
            ]);

            // Before the emails: whoever can't be there at the new hour is not told that they are expected.
            $freed = $changed ? $held->releaseClashes(collect([$session]), $request->user()->id) : 0;

            return [$session, $changed && $request->boolean('notify') ? $changes->notify($session, $before, $data['note'] ?? null) : null, $freed];
        });

        return (new SessionResource($session))->additional([
            /** @var array{sent: int, teachers: int, mail_configured: bool}|null */
            'emails' => $emails,
            /** @var int */
            'spots_freed' => $freed,
        ])->response();
    }
}
