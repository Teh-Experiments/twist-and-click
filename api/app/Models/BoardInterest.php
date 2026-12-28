<?php

namespace App\Models;

use App\Enums\BoardInterestStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student who would like to be in touch with whoever put a post on the bulletin board. */
#[Fillable(['board_post_id', 'user_id', 'status'])]
#[Hidden(['created_at', 'updated_at'])]
class BoardInterest extends Model
{
    protected $attributes = ['status' => 'pending'];

    protected function casts(): array
    {
        return ['status' => BoardInterestStatus::class];
    }

    /** @return BelongsTo<BoardPost, $this> */
    public function post(): BelongsTo
    {
        return $this->belongsTo(BoardPost::class, 'board_post_id');
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
