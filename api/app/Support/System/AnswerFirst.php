<?php

namespace App\Support\System;

use Illuminate\Http\JsonResponse;

/**
 * Lets the visitor go before the work left for after the answer, such as
 * sending an email. PHP-FPM and LiteSpeed end the answer by themselves. PHP
 * inside Apache (mod_php) keeps the visitor waiting until that work is over,
 * so how long an answer takes would tell whether an email was sent: there the
 * answer says its own length and is not compressed, and the browser stops
 * reading once it has it all.
 */
class AnswerFirst
{
    /** @param  (callable(string, string): mixed)|null  $setenv  Apache's own switch, for tests; found by itself otherwise */
    public static function for(JsonResponse $response, ?callable $setenv = null): JsonResponse
    {
        if (function_exists('fastcgi_finish_request') || function_exists('litespeed_finish_request')) {
            return $response;
        }
        $setenv ??= function_exists('apache_setenv') ? apache_setenv(...) : null;
        if ($setenv === null) {
            return $response;
        }
        // Compressed, Apache would send it in pieces and close the last one only at the very end.
        $setenv('no-gzip', '1');

        return $response
            ->header('Content-Length', (string) strlen((string) $response->getContent()))
            ->header('Connection', 'close');
    }
}
