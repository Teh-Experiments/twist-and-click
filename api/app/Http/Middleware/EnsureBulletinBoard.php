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
        abort_unless(BulletinBoard::enabled(), 403, __('board.off'));

        return $next($request);
    }
}
