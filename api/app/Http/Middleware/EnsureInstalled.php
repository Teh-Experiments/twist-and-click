<?php

namespace App\Http\Middleware;

use App\Support\System\Installation;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * "installed" lets a request through only after installation,
 * "installed:no" only before it (used by the install wizard).
 */
class EnsureInstalled
{
    public function handle(Request $request, Closure $next, string $expected = 'yes'): Response
    {
        $wantInstalled = $expected !== 'no';

        if (Installation::isInstalled() !== $wantInstalled) {
            abort(
                $wantInstalled ? 503 : 403,
                $wantInstalled ? __('installer.not_installed') : __('installer.already_installed'),
            );
        }

        return $next($request);
    }
}
