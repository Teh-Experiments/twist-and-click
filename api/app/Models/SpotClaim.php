<?php

namespace App\Models;

use App\Enums\DanceRole;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student filling an open spot in another class's session, in one role. */
#[Fillable(['user_id', 'class_session_id', 'role', 'claimed_at', 'released_at', 'released_by', 'added_by'])]
#[Hidden(['created_at', 'updated_at'])]
class SpotClaim extends Model
{
    protected function casts(): array
    {
        return [
            'role' => DanceRole::class,
            'claimed_at' => 'immutable_datetime',
            'released_at' => 'immutable_datetime',
        ];
    }

    /**
     * Claims that still hold their spot.
     *
     * @param  Builder<self>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->whereNull('released_at');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<ClassSession, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }
}
