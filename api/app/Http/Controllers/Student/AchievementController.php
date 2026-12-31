<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Achievements\Achievements;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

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

    /**
     * Whether they want to see achievements at all, and one badge to show
     * first or to stop showing first: another device may have just chosen its own.
     */
    public function preferences(Request $request, Achievements $achievements): JsonResponse
    {
        // A badge of the catalogue by its key, or one of the school's by the number of its award.
        $badge = ['sometimes', 'string', 'regex:/^([a-z_]{2,30}|school:\d{1,10})$/'];
        $data = $request->validate(['hidden' => ['sometimes', 'boolean'], 'pin' => $badge, 'unpin' => $badge]);
        $user = $request->user();
        DB::transaction(function () use ($user, $data, $achievements) {
            User::lock($user->id);
            $user->refresh();
            if (isset($data['hidden'])) {
                $user->forceFill(['hide_achievements' => $data['hidden']]);
            }
            if (isset($data['pin']) || isset($data['unpin'])) {
                // Only those they still have: one that was taken away leaves its place.
                $pinned = collect($achievements->pinnedBy($user))->reject(fn (string $ref) => $ref === ($data['unpin'] ?? null))
                    ->push(...array_filter([$data['pin'] ?? null]))->unique()->values()->all();
                Validator::make(['pinned' => $pinned], ['pinned' => ['max:5']])->validate();
                $user->forceFill(['pinned_badges' => $pinned]);
            }
            $user->save();
        }, attempts: 3);

        return response()->json($achievements->present($user));
    }
}
