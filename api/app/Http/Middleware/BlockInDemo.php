<?php

namespace App\Http\Middleware;

use App\Support\Demo\DemoMode;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Closes, in the public demo, what could be used for something else or reach
 * the outside world: uploads, new people, passwords, the email account,
 * database copies and the server settings.
 */
class BlockInDemo
{
    public function handle(Request $request, Closure $next): Response
    {
        if (DemoMode::enabled()) {
            return response()->json(['message' => __('system.demo_locked'), 'demo_locked' => true], 403);
        }

        return $next($request);
    }
}
