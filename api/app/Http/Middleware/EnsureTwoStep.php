<?php

namespace App\Http\Middleware;

use App\Support\Security\TwoFactor;
use App\Support\System\DatabaseStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A manager the school asks two-step login of, who has not turned it on: only
 * their profile opens. Unless an update is waiting, which someone has to be
 * able to run. On routes: ->middleware('two-step')
 */
class EnsureTwoStep
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_if(TwoFactor::missing($request->user()) && ! app(DatabaseStatus::class)->updateRequired(), 403, __('privacy.two_step_required'));

        return $next($request);
    }
}
