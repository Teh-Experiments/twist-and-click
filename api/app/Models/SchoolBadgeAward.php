<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One of the school's own badges, handed to a student, with an optional note. */
#[Fillable(['school_badge_id', 'user_id', 'note', 'awarded_by', 'awarded_at', 'seen_at'])]
#[Hidden(['created_at', 'updated_at'])]
class SchoolBadgeAward extends Model
{
    protected function casts(): array
    {
        return ['awarded_at' => 'immutable_datetime', 'seen_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<SchoolBadge, $this> */
    public function badge(): BelongsTo
    {
        return $this->belongsTo(SchoolBadge::class, 'school_badge_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
