<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\ClassSession;
use App\Models\User;
use App\Rules\PersonRules;
use App\Support\Attendance\HandCover;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A manager fills the missing role of one date by hand. */
class HandCoverController extends Controller
{
    public function __construct(private readonly HandCover $cover) {}

    /**
     * The role the date is short of, and the students who could fill it, the best first.
     *
     * @response array{
     *   data: array{
     *     missing: array{role: 'leader'|'follower', count: int}|null,
     *     students: list<array{
     *       id: int,
     *       name: string,
     *       email: string,
     *       phone: string|null,
     *       level: string|null,
     *       roles: list<'leader'|'follower'>,
     *       fit: 'good'|'other'|'unavailable',
     *       reasons: list<'new_style'|'not_now'|'lower_level'|'other_role'|'busy'|'paused'>
     *     }>
     *   }
     * }
     */
    public function index(ClassSession $session): JsonResponse
    {
        $session->load(['danceClass.discipline', 'danceClass.level']);

        return response()->json(['data' => $this->cover->options($session)]);
    }

    /** With "notify", the student gets an email saying the school counts on them. */
    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $data = $request->validate([
            'user_id' => ['required', ...PersonRules::student()],
            'notify' => ['sometimes', 'boolean'],
        ]);
        $student = User::query()->findOrFail((int) $data['user_id']);
        $claim = $this->cover->add($session, $student, $request->user());
        $session->load(['danceClass.discipline', 'danceClass.level', 'danceClass.room']);

        return response()->json([
            'data' => ['id' => $claim->id, 'user_id' => $student->id, 'role' => $claim->role->value],
            'emails' => $request->boolean('notify') ? $this->cover->notify($session, $student, $claim) : null,
        ], 201);
    }
}
