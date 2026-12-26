<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A teacher can't teach one date of their class. The school sorts it out and marks it as such. */
#[Fillable(['class_session_id', 'user_id', 'note', 'handled_at'])]
#[Hidden(['created_at', 'updated_at'])]
class TeacherAbsence extends Model
{
    protected function casts(): array
    {
        return ['handled_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<ClassSession, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }

    /** @return BelongsTo<User, $this> */
    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
