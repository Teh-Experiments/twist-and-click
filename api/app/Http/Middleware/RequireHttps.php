<?php

namespace App\Http\Middleware;

use App\Support\System\HttpsRule;
use App\Support\System\Installation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * "Force HTTPS" for the API and the calendar links. The redirect the app
 * writes in its .htaccess covers the pages, but Apache leaves everything under
 * /api to api/.htaccess, which has no such rule. An address read over plain
 * http goes on to the https one; anything sent over it is turned down, so the
 * mistake shows instead of passwords travelling in the open every time.
 */
class RequireHttps
{
    public function __construct(private readonly HttpsRule $rule) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($this->isHttps($request) || ! Installation::isInstalled() || ! $this->forced()) {
            return $next($request);
        }

        abort_unless($request->isMethodSafe(), 403, __('system.https_only'));

        return redirect()->away('https://'.$request->getHttpHost().$request->getRequestUri(), 301);
    }

    /** The same two signs the rule in the .htaccess looks at, so the two never disagree and redirect for ever. */
    private function isHttps(Request $request): bool
    {
        return $request->isSecure() || strtolower((string) $request->header('X-Forwarded-Proto')) === 'https';
    }

    private function forced(): bool
    {
        // No answer from the database (an update half way, say): the request itself will tell.
        return (bool) rescue(fn () => $this->rule->enabled(), false, false);
    }
}
