<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\ClassSession;
use App\Models\SessionVisitor;
use App\Support\Attendance\Visitors;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** People without an account who come to one class date only. */
class VisitorController extends Controller
{
    /** For the teachers' form too. */
    public const RULES = [
        'name' => ['required', 'string', 'max:120'],
        'role' => ['nullable', 'in:leader,follower,both'],
        'note' => ['nullable', 'string', 'max:200'],
    ];

    public function __construct(private readonly Visitors $visitors) {}

    /** They count as coming that day, even over the places of the room. */
    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $visitor = $this->visitors->add($session, $request->validate(self::RULES), $request->user());

        return response()->json(['data' => ['id' => $visitor->id]], 201);
    }

    public function destroy(SessionVisitor $visitor): Response
    {
        $this->visitors->remove($visitor);

        return response()->noContent();
    }
}
