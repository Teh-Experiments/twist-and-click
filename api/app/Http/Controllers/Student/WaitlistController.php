<?php

namespace App\Http\Controllers\Student;

use App\Enums\DanceRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\DanceClass;
use App\Models\Setting;
use App\Models\WaitlistEntry;
use App\Support\Waitlist\Waitlist;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** A student waits for a place in full classes. The school decides who gets one. */
class WaitlistController extends Controller
{
    public function __construct(private readonly Waitlist $waitlist) {}

    /**
     * The lists they are on, and the classes they can wait for: full, or full
     * for some roles, each with those roles and the one they usually have if it
     * is one of them. None when the school keeps the lists itself (can_join).
     *
     * @response array{
     *   data: list<array{id: int, class: ClassSummary, role: 'leader'|'follower'|'both'|null, since: string}>,
     *   can_join: bool,
     *   full: list<array{class: ClassSummary, roles: list<'leader'|'follower'|'both'>, role: 'leader'|'follower'|'both'|null}>
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $canJoin = Setting::current()->waitlist_join_enabled;

        return response()->json([
            'data' => $this->waitlist->of($request->user())->map(fn (WaitlistEntry $entry) => $this->present($entry)),
            'can_join' => $canJoin,
            'full' => array_map(fn (array $c) => [
                'class' => ClassSummary::of($c['class']),
                'roles' => array_column($c['roles'], 'value'),
                'role' => $c['role']?->value,
            ], $canJoin ? $this->waitlist->open($request->user()) : []),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'dance_class_id' => ['required', 'integer', 'exists:dance_classes,id'],
            'role' => ['nullable', Rule::enum(DanceRole::class)],
        ]);
        $entry = $this->waitlist->join(
            $request->user(),
            DanceClass::query()->with('discipline')->findOrFail((int) $data['dance_class_id']),
            $data['role'] ?? null,
        );

        return response()->json(['data' => $this->present($entry)], 201);
    }

    public function destroy(Request $request, WaitlistEntry $entry): Response
    {
        abort_unless($entry->user_id === $request->user()->id, 404);
        $this->waitlist->leave($entry);

        return response()->noContent();
    }

    /** @return array{id: int, class: ClassSummary, role: 'leader'|'follower'|'both'|null, since: string} */
    private function present(WaitlistEntry $entry): array
    {
        return [
            'id' => $entry->id,
            'class' => ClassSummary::of($entry->danceClass),
            'role' => $entry->role?->value,
            'since' => $entry->created_at->toIso8601ZuluString(),
        ];
    }
}
