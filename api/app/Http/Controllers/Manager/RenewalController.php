<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Term;
use App\Support\Enrolment\Renewals;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Copies enrolments from one term into another. */
class RenewalController extends Controller
{
    /**
     * Who copying another term's enrolments into this one would enrol, and in which classes.
     *
     * @response array{
     *   term_empty: bool,
     *   students: list<array{
     *     id: int,
     *     name: string,
     *     renewed: bool,
     *     classes: list<array{class: ClassSummary, role: 'leader'|'follower'|'both'|null}>
     *   }>
     * }
     */
    public function index(Request $request, Term $term, Renewals $renewals): JsonResponse
    {
        $data = $request->validate(['from_term_id' => $this->otherTerm($term)]);

        return response()->json($renewals->preview(Term::query()->findOrFail((int) $data['from_term_id']), $term));
    }

    /**
     * Copies enrolments from another term into this one (App\Support\Enrolment\Renewals):
     * of the students and classes asked for, or of everyone. "skipped" are
     * the ones the enrolment rules refuse, and why.
     */
    public function store(Request $request, Term $term, Renewals $renewals): JsonResponse
    {
        $data = $request->validate([
            'from_term_id' => $this->otherTerm($term),
            'class_ids' => ['sometimes', 'array'],
            'class_ids.*' => ['integer'],
            'student_ids' => ['sometimes', 'array'],
            'student_ids.*' => ['integer'],
        ]);

        return response()->json($renewals->copy($data['from_term_id'], $term, $data['class_ids'] ?? null, $data['student_ids'] ?? null));
    }

    /** @return list<mixed> */
    private function otherTerm(Term $term): array
    {
        return ['required', 'integer', 'exists:terms,id', Rule::notIn([$term->id])];
    }
}
