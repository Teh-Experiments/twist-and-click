<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Someone who has not chosen a language in their profile sees the app in the
 * one of their browser, or the one picked in its menu. It is noted as it
 * changes, so that their emails come in it too (SchoolMail::localeOf).
 */
class NoteShownLanguage
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        // Only what the app asks for: pictures and downloads carry the browser's own languages.
        if ($user && $user->locale === null && $request->ajax() && $request->headers->has('Accept-Language')
            && $user->shown_locale !== app()->getLocale()) {
            $user->forceFill(['shown_locale' => app()->getLocale()])->saveQuietly();
        }

        return $next($request);
    }
}
