<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\DanceClass;
use App\Models\Term;
use App\Support\Schedule\SchoolClock;
use App\Support\Stats\ClassStats;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Statistics of one weekly class in a term (see ClassStats). */
class ClassStatsController extends Controller
{
    /**
     * One weekly class in a term: every session held, with its absences,
     * balance and open spots, and every student who was enrolled, with their
     * own attendance, plus who came to cover open spots.
     */
    public function show(Request $request, DanceClass $class, SchoolClock $clock, ClassStats $stats): JsonResponse
    {
        $data = $request->validate(['term_id' => ['sometimes', 'integer', Rule::exists('terms', 'id')]]);
        $term = $clock->termOrCurrent($data['term_id'] ?? null);

        return response()->json($stats->of($class, $term));
    }
}
