<?php

namespace App\Http\Controllers\Student;

use App\Enums\BoardCompany;
use App\Enums\BoardGoal;
use App\Enums\BoardKind;
use App\Enums\BoardTime;
use App\Enums\DanceRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\BoardPostResource;
use App\Http\Resources\ClassSummary;
use App\Models\BoardInterest;
use App\Models\BoardPost;
use App\Models\Discipline;
use App\Models\Level;
use App\Support\Partners\BulletinBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** The board where students look for someone to enrol or practise with (App\Support\Partners\BulletinBoard). */
class BoardController extends Controller
{
    public function __construct(private readonly BulletinBoard $board) {}

    /** The others' posts, the student's own with who is interested, and how to write to those who said yes to them. */
    public function index(Request $request): JsonResponse
    {
        $student = $request->user();

        return response()->json([
            'posts' => BoardPostResource::collection($this->board->others($student)),
            'mine' => BoardPostResource::collection($this->board->own($student)),
            'contacts' => $this->board->contacts($student)->map(fn (BoardInterest $i) => [
                'id' => $i->id,
                'kind' => $i->post->kind,
                'name' => $i->post->user->name,
                'email' => $i->post->user->email,
                'about' => $i->post->title(),
            ])->values()->all(),
        ]);
    }

    /** What a post can be about: the classes with dates to come, and the styles with their levels. */
    public function options(): JsonResponse
    {
        return response()->json([
            'classes' => $this->board->classes()->map(fn (array $row) => [
                'term' => ['id' => $row['term']->id, 'name' => $row['term']->name],
                'class' => ClassSummary::in($row['class'], $row['term']),
            ])->values()->all(),
            'styles' => $this->board->styles()->map(fn (Discipline $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'partnered' => $d->partnered,
                'levels' => $d->levels->map(fn (Level $l) => ['id' => $l->id, 'name' => $l->name])->values()->all(),
            ])->values()->all(),
        ]);
    }

    /** Only options to choose from, never a text of their own. */
    public function store(Request $request): JsonResponse
    {
        $practice = Rule::requiredIf(fn () => $request->input('kind') === BoardKind::Practice->value);
        $data = $request->validate([
            'kind' => ['required', Rule::enum(BoardKind::class)],
            'dance_class_id' => ['required_if:kind,class', 'nullable', 'integer', 'exists:dance_classes,id'],
            'term_id' => ['required_if:kind,class', 'nullable', 'integer', 'exists:terms,id'],
            'discipline_id' => [$practice, 'nullable', 'integer', 'exists:disciplines,id'],
            // Empty for any level.
            'level_id' => ['nullable', 'integer', 'exists:levels,id'],
            'company' => [$practice, 'nullable', Rule::enum(BoardCompany::class)],
            // What the student dances: to find one person, in a style with roles.
            'role' => ['required_if:kind,class', 'nullable', Rule::enum(DanceRole::class)],
            // Left empty for no preference.
            'weekdays' => ['array', 'max:7'],
            'weekdays.*' => ['integer', 'distinct', 'between:1,7'],
            'times' => ['array', 'max:3'],
            'times.*' => ['distinct', Rule::enum(BoardTime::class)],
            'goals' => ['array', 'max:5'],
            'goals.*' => ['distinct', Rule::enum(BoardGoal::class)],
        ]);
        $post = $this->board->post($request->user(), BoardKind::from($data['kind']), $data);

        return response()->json(['data' => new BoardPostResource($post)], 201);
    }

    /** Taken down by whoever posted. */
    public function destroy(Request $request, BoardPost $post): Response
    {
        $this->board->takeDown($post, $request->user());

        return response()->noContent();
    }

    /** They would like to be in touch: whoever posted is asked. */
    public function interested(Request $request, BoardPost $post): Response
    {
        $this->board->interested($post, $request->user());

        return response()->noContent();
    }

    public function notInterested(Request $request, BoardPost $post): Response
    {
        $this->board->notInterested($post, $request->user());

        return response()->noContent();
    }

    /** Yes or no to someone interested, from whoever posted. A yes gives them their email address. */
    public function answer(Request $request, BoardInterest $interest): JsonResponse
    {
        $data = $request->validate(['accept' => ['required', 'boolean']]);

        return response()->json(['data' => new BoardPostResource($this->board->answer($interest, $request->user(), (bool) $data['accept']))]);
    }
}
