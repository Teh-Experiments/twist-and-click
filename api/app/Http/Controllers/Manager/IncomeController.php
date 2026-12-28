<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Setting;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\Income;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Statistics > Income: what the school can expect month by month in a year. */
class IncomeController extends Controller
{
    /**
     * @response array{
     *   currency: string,
     *   year: int,
     *   years: list<int>,
     *   months: list<array{
     *     enrolled: float,
     *     projected: float,
     *     students: int,
     *     confirmed: int,
     *     month: string,
     *     disciplines: list<array{id: int, enrolled: float, projected: float}>
     *   }>,
     *   totals: array{enrolled: float, projected: float, students: int},
     *   terms: list<array{
     *     term: array{
     *       id: int,
     *       name: string,
     *       starts_on: string,
     *       ends_on: string,
     *       price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *       prices: list<array{
     *         price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *         price: float,
     *         couple_price: float|null
     *       }>,
     *       bundles: list<array{
     *         name: string,
     *         classes: int,
     *         prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float}>
     *       }>
     *     },
     *     students: int,
     *     enrolments: int,
     *     to_renew: int,
     *     unpriced: int,
     *     plans: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', students: int}>,
     *     bundles: list<array{name: string, students: int}>,
     *     couples: int,
     *     visitors: array{count: int, income: float, unpriced: int, unpriced_session_id: int|null},
     *     enrolled: float,
     *     projected: float
     *   }>,
     *   classes: list<array{enrolled: float, projected: float, students: int, visitors: int, class: ClassSummary}>,
     *   disciplines: list<array{
     *     enrolled: float,
     *     projected: float,
     *     students: int,
     *     id: int,
     *     name: string,
     *     colour: string|null
     *   }>
     * }
     */
    public function show(Request $request, Income $income, SessionScheduler $scheduler): JsonResponse
    {
        $data = $request->validate(['year' => ['sometimes', 'integer', 'min:2000', 'max:2100']]);
        $year = (int) ($data['year'] ?? $scheduler->today()->year);

        return response()->json(['currency' => Setting::current()->currency ?? 'EUR'] + $income->forYear($year));
    }
}
