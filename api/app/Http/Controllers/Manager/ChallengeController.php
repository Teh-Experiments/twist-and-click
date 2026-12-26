<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Challenge;
use App\Support\Engagement\ChallengeProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** The school's shared challenges, such as "1,000 classes together in January". */
class ChallengeController extends Controller
{
    private const WITH = ['danceClass.discipline', 'danceClass.level'];

    public function __construct(private readonly ChallengeProgress $progress) {}

    /** Every challenge, the latest to end first, with how far it got. */
    public function index(): JsonResponse
    {
        $challenges = Challenge::query()->with(self::WITH)->orderByDesc('ends_on')->orderByDesc('id')->get();

        return response()->json(['data' => $challenges->map(fn (Challenge $c) => $this->progress->present($c))->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        $challenge = Challenge::query()->create($this->validated($request) + ['created_by' => $request->user()->id]);

        return response()->json(['data' => $this->progress->present($challenge->load(self::WITH))], 201);
    }

    public function update(Request $request, Challenge $challenge): JsonResponse
    {
        $challenge->update($this->validated($request));

        return response()->json(['data' => $this->progress->present($challenge->load(self::WITH))]);
    }

    public function destroy(Challenge $challenge): Response
    {
        $challenge->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:80'],
            'target' => ['required', 'integer', 'min:1', 'max:100000'],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'ends_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
            'dance_class_id' => ['nullable', 'integer', 'exists:dance_classes,id'],
        ]);

        return $data + ['dance_class_id' => null];
    }
}
