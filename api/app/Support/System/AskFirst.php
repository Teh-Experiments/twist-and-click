<?php

namespace App\Support\System;

use App\Support\Schedule\RemovalImpact;
use Illuminate\Http\JsonResponse;

/**
 * The answer that asks "are you sure?" and has done nothing yet. The web app
 * shows the question and sends the same request again with "confirm".
 *
 * @phpstan-import-type Question from RemovalImpact
 */
class AskFirst
{
    public static function answer(string $message): JsonResponse
    {
        return response()->json([
            /** @var string */
            'message' => $message,
            /** @var true */
            'confirm_required' => true,
        ], 409);
    }

    /**
     * The same, with how much of each thing goes.
     *
     * @param  Question  $question
     */
    public static function about(array $question): JsonResponse
    {
        return response()->json([
            /** @var string */
            'message' => $question['message'],
            /** @var true */
            'confirm_required' => true,
            /** @var array{sessions: int, absences: int, spots: int, visitors: int, students: int, busy: int, changed: int} */
            'impact' => $question['impact'],
        ], 409);
    }
}
