<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\AuditEvent;
use Illuminate\Http\JsonResponse;

/** Settings > System > Activity: the latest lines of the activity log (App\Support\Security\Audit). */
class ActivityController extends Controller
{
    public function index(): JsonResponse
    {
        $events = AuditEvent::query()->latest('created_at')->latest('id')->limit(100)->get()
            ->map(fn (AuditEvent $event) => [
                'id' => $event->id,
                'at' => $event->created_at->toIso8601String(),
                'action' => $event->action,
                'user' => $event->user_name,
                'detail' => $event->detail,
                'ip' => $event->ip,
            ]);

        return response()->json(['data' => $events]);
    }
}
