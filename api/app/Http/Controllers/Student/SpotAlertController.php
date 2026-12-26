<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\DanceClass;
use App\Support\Attendance\SpotAlerts;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The classes a student wants to hear about when a spot opens. Off until they turn one on. */
class SpotAlertController extends Controller
{
    public function __construct(private readonly SpotAlerts $alerts) {}

    /**
     * @response array{data: list<array{class: ClassSummary, enabled: bool}>}
     */
    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->alerts->choicesFor($request->user())->map(fn (array $c) => [
            'class' => ClassSummary::of($c['class']),
            'enabled' => $c['enabled'],
        ])]);
    }

    /**
     * Every class they could cover, on or off in one go.
     *
     * @response array{data: list<array{class: ClassSummary, enabled: bool}>}
     */
    public function updateAll(Request $request): JsonResponse
    {
        $this->alerts->setAll($request->user(), $request->validate(['enabled' => ['required', 'boolean']])['enabled']);

        return $this->index($request);
    }

    /** @response array{data: array{class_id: int, enabled: bool}} */
    public function update(Request $request, DanceClass $class): JsonResponse
    {
        $on = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        $this->alerts->set($request->user(), $class, $on);

        return response()->json(['data' => ['class_id' => $class->id, 'enabled' => $on]]);
    }
}
