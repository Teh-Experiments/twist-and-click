<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\OutboxMessage;
use App\Support\Mail\Outbox;
use App\Support\Mail\SendingLimits;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Settings > Email: what the outbox holds (waiting, sent, failed, too late)
 * and putting failed emails back in the queue.
 */
class OutboxController extends Controller
{
    /**
     * @response array{
     *   counts: array{waiting: int, failed: int, expired: int, sent_today: int},
     *   hourly_limit: int,
     *   daily_limit: int|null,
     *   room: int,
     *   paused_until: string|null,
     *   messages: list<array{
     *     id: int,
     *     kind: string,
     *     subject: string,
     *     to: array{name: string, email: string}|null,
     *     status: 'waiting'|'sent'|'failed'|'expired',
     *     attempts: int,
     *     error: string|null,
     *     created_at: string,
     *     sent_at: string|null
     *   }>
     * }
     */
    public function index(Request $request, SendingLimits $limits): JsonResponse
    {
        $status = $request->validate([
            'status' => ['sometimes', Rule::in([OutboxMessage::WAITING, OutboxMessage::SENT, OutboxMessage::FAILED, OutboxMessage::EXPIRED])],
        ])['status'] ?? null;

        $counts = OutboxMessage::query()->selectRaw('status, count(*) as n')->groupBy('status')->toBase()->pluck('n', 'status');
        $messages = OutboxMessage::query()->with('user:id,name,email')
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->map(fn (OutboxMessage $m) => [
                'id' => $m->id,
                'kind' => $m->kind,
                'subject' => $m->subject,
                'to' => $m->user ? ['name' => $m->user->name, 'email' => $m->user->email] : null,
                'status' => $m->status,
                'attempts' => $m->attempts,
                'error' => $m->last_error,
                'created_at' => $m->created_at?->toIso8601ZuluString(),
                'sent_at' => $m->sent_at?->toIso8601ZuluString(),
            ]);

        return response()->json([
            'counts' => [
                'waiting' => (int) ($counts[OutboxMessage::WAITING] ?? 0),
                'failed' => (int) ($counts[OutboxMessage::FAILED] ?? 0),
                'expired' => (int) ($counts[OutboxMessage::EXPIRED] ?? 0),
                'sent_today' => OutboxMessage::query()->where('sent_at', '>', CarbonImmutable::now()->subDay())->count(),
            ],
            'hourly_limit' => $limits->hourly(),
            'daily_limit' => $limits->daily(),
            // Emails that can still go out now, by both limits.
            'room' => $limits->room(),
            // The provider said its limit is reached: when the outbox tries again.
            'paused_until' => $limits->pausedUntil()?->toIso8601ZuluString(),
            'messages' => $messages,
        ]);
    }

    /** Tries the failed emails again, from the start, and ends a pause. */
    public function retry(Outbox $outbox): JsonResponse
    {
        return response()->json(['retried' => $outbox->retryFailed()]);
    }
}
