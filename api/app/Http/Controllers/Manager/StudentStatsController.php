<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Term;
use App\Models\User;
use App\Support\Achievements\Achievements;
use App\Support\Attendance\Absences;
use App\Support\Progress\StudentHistory;
use App\Support\Progress\StudentLevels;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\StudentStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Statistics of one student, counted from the same history as the student's
 * own progress page (StudentHistory). Attendance comes from absence notices,
 * as on the term statistics; only classes already held count.
 */
class StudentStatsController extends Controller
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly StudentStats $stats,
    ) {}

    /**
     * One student, in a term or (with term=all) in every term: their own
     * attendance overall, per class and week by week, the open spots they
     * covered, and the school's absence limit as it stands for them. Only
     * classes already held count, and only while they were enrolled.
     *
     * @response array{
     *   term: array{id: int, name: string}|null,
     *   student: array{id: int, name: string, active: bool},
     *   totals: array{
     *     sessions: int,
     *     absences: int,
     *     in_time: int,
     *     late: int,
     *     attendance: float|null,
     *     spots_taken: int
     *   },
     *   classes: list<array{
     *     sessions: int,
     *     absences: int,
     *     in_time: int,
     *     late: int,
     *     attendance: float|null,
     *     class: ClassSummary,
     *     role: 'leader'|'follower'|'both'|null,
     *     terms: list<string>
     *   }>,
     *   weeks: list<array{
     *     sessions: int,
     *     absences: int,
     *     in_time: int,
     *     late: int,
     *     attendance: float|null,
     *     week: string,
     *     spots: int
     *   }>,
     *   spots: list<array{
     *     id: int,
     *     session_id: int,
     *     date: string,
     *     start: string,
     *     class: ClassSummary,
     *     role: 'leader'|'follower'
     *   }>,
     *   absence_limit: array{max: int, used: int, term_id: int, term: string}|null
     * }
     */
    public function show(Request $request, User $student): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);
        $data = $request->validate(['term' => ['sometimes', 'string']]);
        $all = ($data['term'] ?? null) === 'all';
        $term = null;
        if (! $all) {
            $term = isset($data['term']) ? Term::query()->find((int) $data['term']) : $this->scheduler->currentTerm();
            abort_if($term === null, 404);
        }

        return response()->json($this->stats->of($student, $term));
    }

    /** The student's badges, as they see them; shown to managers even if the student hid theirs. */
    public function achievements(User $student, Achievements $achievements): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);

        return response()->json($achievements->present($student, forManager: true));
    }

    /**
     * The student's level in each dance style, role by role, as they see it in "My levels".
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
    public function levels(User $student, StudentLevels $levels): JsonResponse
    {
        abort_unless($student->hasRole(Role::Student), 404);

        return response()->json(['styles' => $levels->for($student)]);
    }
}
