<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Support\Achievements\Achievements;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** A student's own badges, and their choices about them. */
class AchievementController extends Controller
{
    /** Their badges: earned, next up and new since they last looked. */
    public function show(Request $request, Achievements $achievements): JsonResponse
    {
        return response()->json($achievements->present($request->user()));
    }

    /** They have been shown their new badges. */
    public function seen(Request $request, Achievements $achievements): Response
    {
        $achievements->markSeen($request->user());

        return response()->noContent();
    }

    /** Whether they want to see achievements at all, and the badges they show first. */
    public function preferences(Request $request, Achievements $achievements): JsonResponse
    {
        $data = $request->validate([
            'hidden' => ['sometimes', 'boolean'],
            'pinned' => ['sometimes', 'array', 'max:5'],
            // A badge of the catalogue by its key, or one of the school's by the number of its award.
            'pinned.*' => ['string', 'distinct', 'regex:/^([a-z_]{2,30}|school:\d{1,10})$/'],
        ]);
        $user = $request->user();
        $user->forceFill(array_filter([
            'hide_achievements' => $data['hidden'] ?? null,
            'pinned_badges' => $data['pinned'] ?? null,
        ], fn ($v) => $v !== null))->save();

        return response()->json($achievements->present($user));
    }
}
