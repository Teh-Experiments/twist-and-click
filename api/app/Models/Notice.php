<?php

namespace App\Models;

use App\Enums\NoticeGroup;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Something one person was told, by notification or email, as the app keeps it for a month. */
#[Fillable(['user_id', 'group', 'title', 'body', 'lines', 'note', 'path', 'push_message_id', 'outbox_message_id', 'available_at'])]
class Notice extends Model
{
    protected function casts(): array
    {
        return [
            'group' => NoticeGroup::class,
            'lines' => 'array',
            'available_at' => 'immutable_datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
