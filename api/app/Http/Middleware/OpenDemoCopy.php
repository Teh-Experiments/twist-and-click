<?php

namespace App\Http\Middleware;

use App\Support\Demo\DemoCopies;
use App\Support\Demo\DemoMode;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * In the public demo, works on the visitor's own copy of the example school
 * (App\Support\Demo\DemoCopies). Before the session starts, which is in the
 * copy too: a login in one copy is worth nothing in another.
 */
class OpenDemoCopy
{
    public function __construct(private readonly DemoCopies $copies) {}

    public function handle(Request $request, Closure $next): Response
    {
        $id = DemoMode::enabled() ? $request->cookie(DemoCopies::COOKIE) : null;
        if (is_string($id) && $this->copies->exists($id)) {
            $this->copies->touch($id);
            $this->copies->open($id);
            config(['session.driver' => 'database']);
        }

        return $next($request);
    }
}
