<?php

namespace App\Http\Middleware;

use App\Support\Partners\BulletinBoard;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The bulletin board, only where the school has it (Settings > School rules). */
class EnsureBulletinBoard
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! BulletinBoard::enabled()) {
            // A page open since before it was switched off says this, not that they are not allowed.
            return response()->json(['message' => __('board.off'), 'switched_off' => true], 403);
        }

        return $next($request);
    }
}
