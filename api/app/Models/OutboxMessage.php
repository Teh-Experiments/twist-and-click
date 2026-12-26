<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One email in the outbox, waiting to be sent, sent, failed or expired. */
#[Fillable(['user_id', 'kind', 'subject', 'payload', 'status', 'attempts', 'last_error', 'available_at', 'expires_at', 'sent_at'])]
#[Hidden(['payload'])]
class OutboxMessage extends Model
{
    public const WAITING = 'waiting';

    public const SENT = 'sent';

    public const FAILED = 'failed';

    public const EXPIRED = 'expired';

    /** Tries before an email is given up on. */
    public const MAX_ATTEMPTS = 5;

    protected function casts(): array
    {
        return [
            'attempts' => 'integer',
            'available_at' => 'immutable_datetime',
            'expires_at' => 'immutable_datetime',
            'sent_at' => 'immutable_datetime',
        ];
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeWaiting(Builder $query): void
    {
        $query->where('status', self::WAITING);
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
