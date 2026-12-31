<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\ClassScheduleChange;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Room;
use App\Support\Schedule\SchoolClock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class RoomController extends Controller
{
    public function __construct(private readonly SchoolClock $clock) {}

    /**
     * Every room. With ?usage=1, each also carries how it is used: its active
     * weekly classes, their minutes a week, and the class with the most students
     * enrolled in the current term (to set against the room's capacity).
     *
     * @response list<Room>|list<Room&array{
     *   classes_count: int,
     *   weekly_minutes: int,
     *   busiest: array{class: ClassSummary, enrolled: int}|null
     * }>
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate(['usage' => ['sometimes', 'boolean']]);
        $rooms = Room::query()->orderBy('name')->get();
        if (! $request->boolean('usage')) {
            return response()->json($rooms);
        }

        $classes = DanceClass::query()->with(['discipline', 'level', 'room'])->where('active', true)->get()->groupBy('room_id');
        $enrolled = $this->clock->currentEnrolments()
            ?->selectRaw('dance_class_id, count(distinct user_id) as n')->groupBy('dance_class_id')->pluck('n', 'dance_class_id')
            ?? collect();

        return response()->json($rooms->map(function (Room $room) use ($classes, $enrolled) {
            $mine = $classes->get($room->id, collect());
            $busiest = $mine->sortByDesc(fn (DanceClass $c) => (int) ($enrolled[$c->id] ?? 0))->first();

            return $room->toArray() + [
                'classes_count' => $mine->count(),
                'weekly_minutes' => (int) $mine->sum('duration_minutes'),
                'busiest' => $busiest && ($enrolled[$busiest->id] ?? 0) > 0
                    ? ['class' => ClassSummary::of($busiest), 'enrolled' => (int) $enrolled[$busiest->id]]
                    : null,
            ];
        }));
    }

    public function store(Request $request): JsonResponse
    {
        return response()->json(Room::query()->create($this->validated($request))->refresh(), 201);
    }

    public function update(Request $request, Room $room): JsonResponse
    {
        $room->update($this->validated($request, $room));

        return response()->json($room);
    }

    public function destroy(Room $room): Response
    {
        $used = $room->classes()->exists() || ClassScheduleChange::query()->where('room_id', $room->id)->exists()
            // One date to come is held there, instead of in its class's room.
            || ClassSession::query()->where('own_room_id', $room->id)->where('date', '>=', $this->clock->today()->toDateString())->exists();
        abort_if($used, 422, __('school.room_in_use'));
        // Old dates of a class that has since moved to another room: they show that one.
        ClassSession::query()->where('room_id', $room->id)->update(['room_id' => null]);
        ClassSession::query()->where('own_room_id', $room->id)->update(['own_room_id' => null]);
        $room->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Room $room = null): array
    {
        return $request->validate([
            // Not sent, it stays as it is: another manager may have just changed it.
            'name' => [$room ? 'filled' : 'required', 'string', 'max:80', Rule::unique('rooms')->ignore($room)],
            'capacity' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'active' => ['sometimes', 'boolean'],
        ]);
    }
}
