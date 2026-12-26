<?php

namespace App\Http\Controllers;

use App\Http\Resources\NoticeResource;
use App\Models\Notice;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** What the logged-in person was told in the last month, whether by notification or email. */
class NoticeController extends Controller
{
    /** More than anyone gets in a month. */
    private const MOST = 200;

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $now = CarbonImmutable::now();
        $notices = Notice::query()->where('user_id', $user->id)
            ->whereBetween('available_at', [$now->subDays(Notices::KEEP_DAYS), $now])
            ->orderByDesc('available_at')->orderByDesc('id')->limit(self::MOST)->get();

        return response()->json([
            'data' => NoticeResource::collection($notices),
            // When they last opened the list: newer ones get a dot.
            'seen_at' => $user->notices_seen_at?->toIso8601ZuluString(),
        ]);
    }

    /** They opened the list: the dot on the bell goes away. */
    public function seen(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->forceFill(['notices_seen_at' => CarbonImmutable::now()])->save();

        return response()->json(['seen_at' => $user->notices_seen_at->toIso8601ZuluString()]);
    }
}
