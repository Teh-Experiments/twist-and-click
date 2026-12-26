<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Models\SpotClaim;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\OpenSpots;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Open spots a student can take now, and the spots they have taken. */
class SpotController extends Controller
{
    public function __construct(private readonly OpenSpots $spots, private readonly SessionScheduler $scheduler) {}

    /**
     * @response array{
     *   enabled: bool,
     *   available: list<SessionResource&array{open: array{role: 'leader'|'follower', count: int}}>,
     *   mine: list<array{id: int, role: 'leader'|'follower', claimed_at: string, by_school: bool, session: SessionResource}>,
     *   pause: array{starts_on: string, ends_on: string|null}|null,
     *   timezone: string
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $available = $this->spots->availableFor($user)->map(fn (array $a) => (new SessionResource($a['session']))->resolve($request) + [
            'open' => $a['open'],
        ]);

        $mine = SpotClaim::query()
            ->active()
            ->with(['session.danceClass.discipline', 'session.danceClass.level', 'session.danceClass.room', 'session.holiday'])
            ->where('user_id', $user->id)
            ->whereHas('session', fn ($q) => $q->where('ends_at', '>', CarbonImmutable::now()))
            ->get()
            ->sortBy(fn (SpotClaim $c) => $c->session->starts_at)
            ->map(fn (SpotClaim $c) => [
                'id' => $c->id,
                'role' => $c->role->value,
                'claimed_at' => $c->claimed_at->toIso8601ZuluString(),
                // The school put them there, instead of them taking the spot.
                'by_school' => $c->added_by !== null,
                'session' => new SessionResource($c->session),
            ])
            ->values();

        return response()->json([
            'enabled' => $this->spots->enabled(),
            'available' => $available,
            'mine' => $mine,
            // Why nothing is offered to them, when it is that.
            'pause' => ($p = $this->spots->pauseNow($user)) ? ['starts_on' => $p->starts_on->toDateString(), 'ends_on' => $p->ends_on?->toDateString()] : null,
            'timezone' => $this->scheduler->timezone(),
        ]);
    }

    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $claim = $this->spots->claim($request->user(), $session);

        return response()->json(['data' => [
            'id' => $claim->id,
            'role' => $claim->role->value,
            'class_session_id' => $claim->class_session_id,
        ]], 201);
    }

    public function destroy(Request $request, ClassSession $session, NotComing $notComing): Response
    {
        $claim = SpotClaim::query()
            ->active()
            ->where('user_id', $request->user()->id)
            ->where('class_session_id', $session->id)
            ->firstOrFail();
        $notComing->giveBack($claim);

        return response()->noContent();
    }
}
