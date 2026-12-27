<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\Term;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\TopStudents;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Statistics > Income: the ten students who bring in the most, in a year or a term. */
class TopStudentsController extends Controller
{
    /**
     * @response array{
     *   currency: string,
     *   data: list<array{
     *     user_id: int,
     *     name: string,
     *     active: bool,
     *     enrolled: float,
     *     projected: float,
     *     enrolments: int,
     *     attendance: float|null,
     *     drifting: array{kind: 'missed_row', count: int}|array{kind: 'falling', before: float, now: float}|array{kind: 'not_renewed', term: string}|array{kind: 'not_back', term: string}|null
     *   }>,
     *   tied: int
     * }
     */
    public function index(Request $request, TopStudents $top, SessionScheduler $scheduler): JsonResponse
    {
        $data = $request->validate([
            'year' => ['sometimes', 'integer', 'min:2000', 'max:2100'],
            'term_id' => ['sometimes', 'integer', Rule::exists('terms', 'id')],
        ]);
        $list = isset($data['term_id'])
            ? $top->ofTerm(Term::query()->with('classPrices')->findOrFail((int) $data['term_id']))
            : $top->ofYear((int) ($data['year'] ?? $scheduler->today()->year));

        return response()->json(['currency' => Setting::current()->currency ?? 'EUR'] + $list);
    }
}
