<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Term;
use App\Support\Enrolment\ClassLimits;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** How many students each class takes in a term, for the form of that term, which saves them (see TermController). */
class ClassLimitController extends Controller
{
    /**
     * With each class, its room's capacity and its own number for the term,
     * when it has one. Without a term, what a new one starts with.
     *
     * @response array{data: list<array{class: ClassSummary, capacity: int|null, max_students: int|null}>}
     */
    public function index(Request $request, ClassLimits $limits): JsonResponse
    {
        $id = $request->validate(['term_id' => ['sometimes', 'integer', 'exists:terms,id']])['term_id'] ?? null;

        return response()->json(['data' => $limits->listed($id === null ? null : Term::query()->findOrFail((int) $id))
            ->map(fn (array $row) => [
                'class' => ClassSummary::of($row['class']),
                'capacity' => $row['class']->room->capacity,
                'max_students' => $row['max_students'],
            ])]);
    }
}
