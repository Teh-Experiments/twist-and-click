<?php

namespace App\Models;

use App\Casts\PlainDate;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A recovery the student has used (they went to another class to make up for an absence). */
#[Fillable(['user_id', 'used_on', 'note', 'recorded_by'])]
#[Hidden(['created_at', 'updated_at'])]
class RecoveryUse extends Model
{
    protected function casts(): array
    {
        return ['used_on' => PlainDate::class];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
