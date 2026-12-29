<?php

namespace App\Support\System;

use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;

/**
 * Something this school has switched off. A page open since before says so,
 * instead of telling somebody they are not allowed.
 */
class SwitchedOff
{
    public static function answer(string $message): JsonResponse
    {
        return response()->json(['message' => $message, 'switched_off' => true], 403);
    }

    /** Go on only where the school has it on. */
    public static function unless(bool $on, string $message): void
    {
        if (! $on) {
            throw new HttpResponseException(self::answer($message));
        }
    }
}
