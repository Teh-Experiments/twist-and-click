<?php

namespace App\Models;

use App\Enums\DanceRole;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Someone without an account who comes to one class date only. */
#[Fillable(['class_session_id', 'name', 'role', 'note', 'price', 'added_by'])]
#[Hidden(['created_at', 'updated_at'])]
class SessionVisitor extends Model
{
    protected function casts(): array
    {
        return ['role' => DanceRole::class, 'price' => 'float'];
    }

    /** @return BelongsTo<ClassSession, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }
}
