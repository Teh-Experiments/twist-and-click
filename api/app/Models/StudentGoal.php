<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** The number of classes a student wants to dance in a term, chosen by themselves. */
#[Fillable(['user_id', 'term_id', 'classes'])]
#[Hidden(['created_at', 'updated_at'])]
class StudentGoal extends Model
{
    protected function casts(): array
    {
        return ['classes' => 'integer'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }
}
