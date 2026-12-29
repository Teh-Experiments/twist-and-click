<?php

namespace App\Http\Middleware;

use App\Support\Partners\BulletinBoard;
use App\Support\System\SwitchedOff;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The bulletin board, only where the school has it (Settings > School rules). */
class EnsureBulletinBoard
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! BulletinBoard::enabled()) {
            return SwitchedOff::answer(__('board.off'));
        }

        return $next($request);
    }
}
