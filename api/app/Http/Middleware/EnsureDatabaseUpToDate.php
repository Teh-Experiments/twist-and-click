<?php

namespace App\Http\Middleware;

use App\Support\System\DatabaseStatus;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * While a new version's database changes are pending, the app's pages answer
 * 503 with update_required, so the Angular app can show the update screen
 * instead of failing on missing tables or columns.
 */
class EnsureDatabaseUpToDate
{
    public function __construct(private readonly DatabaseStatus $status) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($this->status->updateRequired()) {
            return response()->json([
                'message' => __('system.update_required'),
                'update_required' => true,
            ], 503);
        }

        return $next($request);
    }
}
