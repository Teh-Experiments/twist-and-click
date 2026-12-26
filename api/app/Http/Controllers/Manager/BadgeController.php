<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\DanceClass;
use App\Models\SchoolBadge;
use App\Models\SchoolBadgeAward;
use App\Models\User;
use App\Support\Achievements\Achievements;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;

/**
 * The school's own badges: managers make them and hand them to students,
 * one by one or to a whole class, with an optional note.
 */
class BadgeController extends Controller
{
    /** Awards sent with each badge; the rest come from awards(). */
    public const AWARDS_SHOWN = 8;

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /**
     * Every badge of the school with its latest awards and how many it has, and the figures about the app's badges.
     *
     * @response array{
     *   figures: array{enabled: bool, students: int, earned_lately: int, on_a_run: int},
     *   icons: list<string>,
     *   tones: list<'peach'|'pink'|'mint'|'sky'|'brand'|'stage'|'muted'>,
     *   badges: list<array{
     *     id: int,
     *     name: string,
     *     description: string|null,
     *     icon: string,
     *     tone: 'peach'|'pink'|'mint'|'sky'|'brand'|'stage'|'muted',
     *     awards_count: int,
     *     awards: list<array{id: int, student: array{id: int, name: string}, note: string|null, awarded_on: string}>
     *   }>
     * }
     */
    public function index(Achievements $achievements): JsonResponse
    {
        $badges = SchoolBadge::query()
            ->withCount('awards')
            ->with(['awards' => fn ($q) => $this->latest($q)->limit(self::AWARDS_SHOWN)])
            ->orderBy('name')->get();

        return response()->json([
            'figures' => $achievements->figures(),
            'icons' => SchoolBadge::ICONS,
            'tones' => SchoolBadge::TONES,
            'badges' => $badges->map(fn (SchoolBadge $b) => [
                'id' => $b->id,
                'name' => $b->name,
                'description' => $b->description,
                'icon' => $b->icon,
                'tone' => $b->tone,
                'awards_count' => (int) $b->awards_count,
                'awards' => $this->awardRows($b->awards),
            ])->values(),
        ]);
    }

    /** Everyone who has a badge, latest first. */
    public function awards(SchoolBadge $badge): JsonResponse
    {
        return response()->json(['data' => $this->awardRows($this->latest($badge->awards())->get())]);
    }

    /**
     * @param  HasMany<SchoolBadgeAward, SchoolBadge>  $query
     * @return HasMany<SchoolBadgeAward, SchoolBadge>
     */
    private function latest(HasMany $query): HasMany
    {
        return $query->with('user:id,name')->orderByDesc('awarded_at')->orderByDesc('id');
    }

    /**
     * @param  Collection<int, SchoolBadgeAward>  $awards
     * @return list<array{id: int, student: array{id: int, name: string}, note: string|null, awarded_on: string}>
     */
    private function awardRows(Collection $awards): array
    {
        $zone = $this->scheduler->timezone();

        return $awards->map(fn (SchoolBadgeAward $a) => [
            'id' => $a->id,
            'student' => ['id' => $a->user->id, 'name' => $a->user->name],
            'note' => $a->note,
            'awarded_on' => $a->awarded_at->setTimezone($zone)->toDateString(),
        ])->values()->all();
    }

    /**
     * @response JsonResponse<array{
     *   id: int,
     *   name: string,
     *   description: string|null,
     *   icon: string,
     *   tone: 'peach'|'pink'|'mint'|'sky'|'brand'|'stage'|'muted'
     * }, 201>
     */
    public function store(Request $request): JsonResponse
    {
        return response()->json(SchoolBadge::query()->create($this->validated($request))->refresh(), 201);
    }

    /**
     * @response array{
     *   id: int,
     *   name: string,
     *   description: string|null,
     *   icon: string,
     *   tone: 'peach'|'pink'|'mint'|'sky'|'brand'|'stage'|'muted'
     * }
     */
    public function update(Request $request, SchoolBadge $badge): JsonResponse
    {
        $badge->update($this->validated($request));

        return response()->json($badge);
    }

    /** Deleting a badge takes it from everyone who had it. */
    public function destroy(SchoolBadge $badge): JsonResponse
    {
        $badge->delete();

        return response()->json(null, 204);
    }

    /**
     * Hand the badge to some students, or to everyone in a class right now.
     * A student can get the same badge more than once.
     */
    public function award(Request $request, SchoolBadge $badge): JsonResponse
    {
        $data = $request->validate([
            'student_ids' => ['required_without:class_id', 'array', 'max:500'],
            'student_ids.*' => ['integer'],
            'class_id' => ['sometimes', 'integer', Rule::exists('dance_classes', 'id')],
            'note' => ['sometimes', 'nullable', 'string', 'max:200'],
        ], [], ['note' => __('validation.attributes.message')]);
        $ids = $request->collect('student_ids')->map(fn (mixed $id): int => (int) $id)->values();
        if (isset($data['class_id'])) {
            $class = DanceClass::query()->findOrFail((int) $data['class_id']);
            $ids = $ids->concat($this->scheduler->currentEnrolments()?->where('dance_class_id', $class->id)->pluck('user_id') ?? []);
        }
        $students = User::query()->whereIn('id', $ids->unique())->where('role', Role::Student->value)->whereNull('erased_at')->pluck('id');
        $now = CarbonImmutable::now();
        // All or none, in one go.
        SchoolBadgeAward::query()->insert($students->map(fn (int $id) => [
            'school_badge_id' => $badge->id, 'user_id' => $id, 'note' => $data['note'] ?? null,
            'awarded_by' => $request->user()->id, 'awarded_at' => $now, 'created_at' => $now, 'updated_at' => $now,
        ])->all());

        return response()->json(['awarded' => $students->count()], 201);
    }

    /** Take back one award, for example one given by mistake. */
    public function removeAward(SchoolBadgeAward $award): JsonResponse
    {
        $award->delete();

        return response()->json(null, 204);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:60'],
            'description' => ['sometimes', 'nullable', 'string', 'max:200'],
            'icon' => ['required', Rule::in(SchoolBadge::ICONS)],
            'tone' => ['required', Rule::in(SchoolBadge::TONES)],
        ]);
    }
}
