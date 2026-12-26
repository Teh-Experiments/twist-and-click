<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Engagement\DriftingStudents;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Students who may be drifting away, so the school can reach out before they quit. */
class DriftingController extends Controller
{
    /**
     * @response array{
     *   data: list<array{
     *     id: int,
     *     name: string,
     *     email: string,
     *     phone: string|null,
     *     reasons: list<array{kind: 'missed_row', count: int}|array{kind: 'falling', before: float, now: float}|array{kind: 'not_renewed', term: string}|array{kind: 'not_back', term: string}>,
     *     last_danced: string|null
     *   }>,
     *   reached_out: int
     * }
     */
    public function index(DriftingStudents $drifting): JsonResponse
    {
        return response()->json($drifting->list());
    }

    /**
     * A manager got in touch (or takes it back): the student leaves the list
     * for 30 days.
     */
    public function reachedOut(Request $request, User $student): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);
        $data = $request->validate(['done' => ['required', 'boolean']]);
        $student->forceFill(['reached_out_at' => $data['done'] ? CarbonImmutable::now() : null])->save();

        return response()->json(['reached_out_at' => $student->reached_out_at?->toIso8601ZuluString()]);
    }
}
