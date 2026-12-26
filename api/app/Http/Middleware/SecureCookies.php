<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * On HTTPS, the session and XSRF cookies are only ever sent over HTTPS,
 * unless SESSION_SECURE_COOKIE in api/.env says otherwise.
 */
class SecureCookies
{
    public function handle(Request $request, Closure $next): Response
    {
        if (config('session.secure') === null && $request->isSecure()) {
            config(['session.secure' => true]);
        }

        return $next($request);
    }
}
