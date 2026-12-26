<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Support\Progress\StudentProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** A student's own progress: how much and how steadily they have danced. */
class ProgressController extends Controller
{
    /**
     * The progress page, for this term (the default), this year or ever.
     *
     * @response array{
     *   period: 'term'|'year'|'all',
     *   term: array{id: int, name: string}|null,
     *   summary: array{
     *     held: int,
     *     own_danced: int,
     *     attendance: float|null,
     *     danced: int,
     *     minutes: int,
     *     spots: int,
     *     recoveries: int,
     *     notices: int,
     *     late: int
     *   },
     *   goal: array{classes: int|null, planned: int, danced: int, reached: bool}|null,
     *   previous: array{
     *     held: int,
     *     own_danced: int,
     *     attendance: float|null,
     *     danced: int,
     *     minutes: int,
     *     spots: int,
     *     recoveries: int,
     *     notices: int,
     *     late: int,
     *     name: string
     *   }|null,
     *   disciplines: list<array{id: int, name: string, colour: string|null, danced: int, minutes: int}>,
     *   roles: array{leader: int, follower: int, both: int},
     *   activity: array{
     *     from: string,
     *     to: string,
     *     days: list<array{
     *       date: string,
     *       kind: 'class'|'spot'|'recovery',
     *       outcome: 'danced'|'notice'|'late'|'no_show',
     *       discipline: array{id: int, name: string, colour: string|null}|null,
     *       level: string|null,
     *       start: string|null
     *     }>,
     *     holidays: list<array{name: string, starts_on: string, ends_on: string}>
     *   },
     *   weeks: list<array{week: string, danced: int, minutes: int, parts: list<array{id: int, danced: int}>}>,
     *   styles: list<array{id: int, name: string, colour: string|null}>,
     *   bests: array{
     *     since: string|null,
     *     danced: int,
     *     minutes: int,
     *     busiest_week: array{week: string, danced: int}|null,
     *     best_term: array{name: string, held: int, attendance: float}|null
     *   }
     * }
     */
    public function show(Request $request, StudentProgress $progress): JsonResponse
    {
        $data = $request->validate(['period' => ['sometimes', Rule::in(StudentProgress::PERIODS)]]);

        return response()->json($progress->for($request->user(), $data['period'] ?? 'term'));
    }
}
