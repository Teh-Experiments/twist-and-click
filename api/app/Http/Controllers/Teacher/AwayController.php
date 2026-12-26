<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Models\ClassSession;
use App\Support\Schedule\TeacherAway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** "I can't teach this class": a teacher tells the managers about one date of a class of theirs. */
class AwayController extends Controller
{
    public function __construct(private readonly TeacherAway $away) {}

    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $data = $request->validate(['note' => ['sometimes', 'nullable', 'string', 'max:500']]);
        $absence = $this->away->report($request->user(), $session, $data['note'] ?? null);

        return response()->json(['data' => ['id' => $absence->id, 'note' => $absence->note]], 201);
    }

    /** They can teach it after all. */
    public function destroy(Request $request, ClassSession $session): Response
    {
        $this->away->withdraw($request->user(), $session);

        return response()->noContent();
    }
}
