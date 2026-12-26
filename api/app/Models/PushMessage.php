<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One notification waiting to be sent. It is deleted once it has left. */
#[Fillable(['user_id', 'kind', 'payload', 'emailed', 'attempts', 'available_at', 'expires_at'])]
#[Hidden(['payload'])]
class PushMessage extends Model
{
    protected function casts(): array
    {
        return [
            'emailed' => 'boolean',
            'attempts' => 'integer',
            'available_at' => 'immutable_datetime',
            'expires_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
