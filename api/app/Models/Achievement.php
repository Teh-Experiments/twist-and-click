<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A step of a badge a student has earned. Never taken away. */
#[Fillable(['user_id', 'badge', 'step', 'earned_at', 'seen_at'])]
#[Hidden(['created_at', 'updated_at'])]
class Achievement extends Model
{
    protected function casts(): array
    {
        return ['step' => 'integer', 'earned_at' => 'immutable_datetime', 'seen_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
