<?php

namespace App\Http\Middleware;

use App\Support\System\Languages;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Answers in the language the interface is showing (sent by Angular as
 * Accept-Language), so validation messages match the screen.
 */
class SetLocale
{
    public function handle(Request $request, Closure $next): Response
    {
        $locale = $request->getPreferredLanguage(Languages::ALL);
        if ($locale) {
            app()->setLocale($locale);
        }

        return $next($request);
    }
}
