<?php

namespace App\Http\Middleware;

use App\Support\Partners\PartnerBoard;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** The partner board, only where the school has it (Settings > School rules). */
class EnsurePartnerBoard
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(PartnerBoard::enabled(), 403, __('board.off'));

        return $next($request);
    }
}
