<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Support\Progress\StudentLevels;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** "My levels": a student's level in each dance style, role by role. */
class LevelController extends Controller
{
    /**
     * Their level per style and role, with the levels each role went through.
     *
     * @response array{
     *   styles: list<array{
     *     discipline: array{id: int, name: string, colour: string|null},
     *     ladder: list<array{id: int, name: string}>,
     *     active: bool,
     *     roles: list<array{
     *       role: 'leader'|'follower'|null,
     *       active: bool,
     *       level: array{id: int, name: string},
     *       step: int,
     *       since: string,
     *       steps: list<array{
     *         level: array{id: int, name: string},
     *         step: int,
     *         since: string,
     *         until: string|null,
     *         current: bool
     *       }>
     *     }>
     *   }>
     * }
     */
    public function show(Request $request, StudentLevels $levels): JsonResponse
    {
        return response()->json(['styles' => $levels->for($request->user())]);
    }
}
