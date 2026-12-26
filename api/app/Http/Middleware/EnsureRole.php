<?php

namespace App\Http\Middleware;

use App\Enums\Role;
use App\Support\Security\TwoFactor;
use App\Support\System\DatabaseStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Usage on routes: ->middleware('role:manager')
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        $allowed = array_map(fn (string $role) => Role::from($role), $roles);

        abort_unless($user && in_array($user->role, $allowed, true), 403);
        // A manager the school asks two-step login of, who has not turned it on: only their
        // profile opens. Unless an update is waiting, which someone has to be able to run.
        abort_if(TwoFactor::missing($user) && ! app(DatabaseStatus::class)->updateRequired(), 403, __('privacy.two_step_required'));

        return $next($request);
    }
}
