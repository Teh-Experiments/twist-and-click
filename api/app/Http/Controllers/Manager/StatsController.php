<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Term;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\TermStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Term statistics: attendance, balance, open spots and enrolments (see TermStats). */
class StatsController extends Controller
{
    /**
     * @response array{
     *   term: array{id: int, name: string},
     *   sessions_held: int,
     *   totals: array{expected: int, absences: int, in_time: int, late: int, attendance: float|null},
     *   spots: array{offered: int, taken: int},
     *   classes: list<array{
     *     class: ClassSummary,
     *     enrolled: int,
     *     claimed: int,
     *     balance: array{avg_leaders: float, avg_followers: float, unbalanced_sessions: int}|null,
     *     spots_offered: int,
     *     sessions: int,
     *     expected: int,
     *     absences: int,
     *     in_time: int,
     *     late: int,
     *     attendance: float|null
     *   }>,
     *   students: list<array{
     *     user_id: int,
     *     name: string,
     *     deleted: bool,
     *     sessions: int,
     *     absences: int,
     *     in_time: int,
     *     late: int,
     *     spots_taken: int,
     *     attendance: float|null
     *   }>,
     *   weeks: list<array{
     *     week: string,
     *     sessions: int,
     *     expected: int,
     *     absences: int,
     *     attendance: float|null,
     *     spots: int
     *   }>,
     *   enrolments: array{
     *     terms: list<array{id: int, name: string}>,
     *     rows: list<array{
     *       class: ClassSummary,
     *       counts: array<string, int>,
     *       roles: array{leader: int, follower: int, both: int}|null
     *     }>
     *   }
     * }
     */
    public function show(Request $request, SessionScheduler $scheduler, TermStats $stats): JsonResponse
    {
        $data = $request->validate(['term_id' => ['sometimes', 'integer', Rule::exists('terms', 'id')]]);
        $term = isset($data['term_id']) ? Term::query()->findOrFail((int) $data['term_id']) : $scheduler->currentTerm();
        abort_if($term === null, 404);

        return response()->json($stats->of($term));
    }
}
