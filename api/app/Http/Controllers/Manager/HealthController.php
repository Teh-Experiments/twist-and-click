<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Support\System\Diagnostics;
use App\Support\System\HealthCheck;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Settings > System > Health: the app checks its own install. */
class HealthController extends Controller
{
    /**
     * @response array{
     *   checks: list<array{
     *     key: string,
     *     state: 'ok'|'warn'|'fail'|'unknown',
     *     detail: array{
     *       url?: string,
     *       last_run?: string|null,
     *       tested_at?: string|null,
     *       free?: int,
     *       used?: int,
     *       limit?: int,
     *       managers?: list<string>,
     *       services?: list<string>,
     *       domain?: string,
     *       found?: 'both'|'provider'|'only_spf'|'only_dkim'|'none'|'two_spf'|'borrowed'|'no_answer',
     *       version?: string,
     *       support_ends?: string|null
     *     }|null
     *   }>,
     *   checked_at: string
     * }
     */
    public function show(Request $request, HealthCheck $health): JsonResponse
    {
        return response()->json([
            'checks' => $health->run($request),
            'checked_at' => CarbonImmutable::now()->toIso8601ZuluString(),
        ]);
    }

    /** Plain text for the manager to paste in an email to whoever helps them. */
    public function diagnostics(Request $request, HealthCheck $health, Diagnostics $diagnostics): JsonResponse
    {
        return response()->json(['text' => $diagnostics->text($health->run($request))]);
    }
}
