<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Middleware\TrustProxies as Middleware;
use Illuminate\Http\Request;

/**
 * Most hosting serves PHP directly or behind its own proxy. By default only
 * the forwarded protocol and port are believed, so the app knows it is on
 * HTTPS, but not a forwarded client address: anyone can send that header,
 * and believing it would let a visitor dodge the login attempt limits.
 *
 * Behind a known proxy or CDN, list its addresses in DANCE_TRUSTED_PROXIES
 * (comma separated, or * for "whoever connects") to also trust X-Forwarded-For.
 */
class TrustProxies extends Middleware
{
    public function handle(Request $request, Closure $next)
    {
        $proxies = config('dance.trusted_proxies');

        if (filled($proxies)) {
            $this->proxies = $proxies;
        } else {
            $this->proxies = '*';
            $this->headers = Request::HEADER_X_FORWARDED_PROTO | Request::HEADER_X_FORWARDED_PORT;
        }

        return parent::handle($request, $next);
    }
}
