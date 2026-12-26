<?php

namespace App\Support\System;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Laravel writes the messages of its own errors in English ("Server Error",
 * "Too Many Attempts."). The web app shows what the API says, so they are put
 * in the language of the screen here. The app's own messages stay as they are:
 * none of them uses these statuses, except 503.
 */
final class ErrorTexts
{
    private const TEXTS = [
        401 => 'errors.logged_out',
        404 => 'errors.not_found',
        413 => 'errors.too_large',
        429 => 'errors.too_many',
        500 => 'errors.server',
        503 => 'errors.updating',
    ];

    public static function translate(Response $response, Request $request): Response
    {
        $text = self::TEXTS[$response->getStatusCode()] ?? null;
        if ($text === null || ! $response instanceof JsonResponse || self::keep($response)) {
            return $response;
        }
        // An error can come before SetLocale has run.
        $message = __($text, [], $request->getPreferredLanguage(Languages::ALL));

        return $response->setData(['message' => $message] + $response->getData(true));
    }

    private static function keep(JsonResponse $response): bool
    {
        return match ($response->getStatusCode()) {
            // While developing, the message is the error itself.
            500 => (bool) config('app.debug'),
            // "The email could not be sent" is the app's; this one is Laravel's, for "php artisan down".
            503 => $response->getData(true)['message'] !== 'Service Unavailable',
            default => false,
        };
    }
}
