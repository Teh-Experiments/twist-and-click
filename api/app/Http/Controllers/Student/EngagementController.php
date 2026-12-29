<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\Challenge;
use App\Models\Term;
use App\Support\Engagement\ChallengeProgress;
use App\Support\Progress\TermGoal;
use App\Support\Progress\TermWrapUp;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A student's own goal, the school's challenges they are part of and their term on one card. */
class EngagementController extends Controller
{
    /**
     * Their goal for the current term (null takes it away). The term it was
     * typed for goes with it, in case another has begun since.
     *
     * @response array{classes: int|null}
     */
    public function goal(Request $request, SessionScheduler $scheduler, TermGoal $goals): JsonResponse
    {
        $data = $request->validate(['classes' => ['present', 'nullable', 'integer', 'min:1', 'max:'.TermGoal::MAX], 'term_id' => ['required', 'integer']]);
        $term = $scheduler->currentTerm();
        abort_if($term === null, 422, __('students.no_term'));
        // Typed before midnight for a term that is over since.
        abort_if($term->id !== (int) $data['term_id'], 422, __('students.goal_term_over'));
        $goals->set($request->user(), $term, $data['classes']);

        return response()->json(['classes' => $data['classes']]);
    }

    /**
     * The challenges running now, about to start (a week before) or ended in
     * the last two weeks that they are part of, with their own share.
     */
    public function challenges(Request $request, SessionScheduler $scheduler, ChallengeProgress $progress): JsonResponse
    {
        $today = $scheduler->today();
        $id = $request->user()->id;
        $challenges = Challenge::query()->with(['danceClass.discipline', 'danceClass.level'])
            ->where('starts_on', '<=', $today->addDays(7)->toDateString())
            ->where('ends_on', '>=', $today->subDays(14)->toDateString())
            ->orderBy('ends_on')->get()
            ->filter(fn (Challenge $c) => $progress->includes($c, $id));

        return response()->json(['data' => $challenges->map(fn (Challenge $c) => $progress->present($c, $id))->values()]);
    }

    /**
     * Their term on one card: the term they ask for, or the one Home offers
     * ("offered" says whether Home shows it now), or else the current one.
     *
     * @response array{
     *   term: array{id: int, name: string, starts_on: string, ends_on: string, finished: bool},
     *   school: string,
     *   name: string,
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
     *   top_style: array{name: string, danced: int}|null,
     *   styles: int,
     *   longest_run: int,
     *   badges: list<array{key: string|null, step: int, name: string|null}>,
     *   goal: array{classes: int, reached: bool}|null,
     *   offered: bool
     * }
     */
    public function wrapUp(Request $request, SessionScheduler $scheduler, TermWrapUp $wrapUp): JsonResponse
    {
        $data = $request->validate(['term_id' => ['sometimes', 'integer']]);
        $offered = $wrapUp->offered($request->user());
        $term = isset($data['term_id'])
            ? Term::query()->whereKey($data['term_id'])->whereHas('enrolments', fn ($q) => $q->where('user_id', $request->user()->id))->first()
            : $offered ?? $scheduler->currentTerm();
        abort_if($term === null, 404);

        return response()->json($wrapUp->for($request->user(), $term) + ['offered' => $offered?->id === $term->id]);
    }
}
