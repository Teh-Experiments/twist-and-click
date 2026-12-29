<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\TermChange;
use App\Support\Mail\SchoolMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The guide from one term to the next: who goes on, and enrolling them. */
class TermChangeController extends Controller
{
    public function __construct(private readonly TermChange $change) {}

    /** Of the term asked for, or of the one to close now. Without any term, all empty. */
    public function show(Request $request): JsonResponse
    {
        $data = $request->validate(['term_id' => ['sometimes', 'integer', 'exists:terms,id']]);
        $term = isset($data['term_id']) ? Term::query()->findOrFail((int) $data['term_id']) : $this->change->closing();
        $next = $term ? $this->change->next($term) : null;

        return response()->json([
            /** @var array{id: int, name: string, starts_on: string, ends_on: string, period: 'monthly'|'bimonthly'|'quarterly'}|null */
            'term' => $term,
            /** @var array{id: int, name: string, starts_on: string, ends_on: string, period: 'monthly'|'bimonthly'|'quarterly'}|null */
            'next' => $next,
            'mail_configured' => SchoolMail::configured(),
            /** @var list<array{id: int, name: string, going_on: bool|null, enrolled: bool, reminded_at: string|null, classes: list<array{class: ClassSummary, role: 'leader'|'follower'|'both'|null, runs: bool, enrolled: bool, added_later: bool}>}> */
            'students' => $term ? $this->change->students($term, $next) : [],
        ]);
    }

    /** Marks whether a student of the term goes on in the next one; null takes the mark back. */
    public function mark(Request $request, Term $term, User $student): JsonResponse
    {
        $data = $request->validate(['going_on' => ['present', 'nullable', 'boolean']]);
        $goingOn = $data['going_on'] === null ? null : (bool) $data['going_on'];
        $this->change->mark($term, $student, $goingOn);

        return response()->json(['going_on' => $goingOn]);
    }

    /** Enrols in the next term everyone marked as going on who is not in it yet. */
    public function enrol(Term $term): JsonResponse
    {
        $next = $this->change->next($term);
        abort_if($next === null, 422, __('school.term_no_next'));

        return response()->json($this->change->enrol($term, $next));
    }
}
