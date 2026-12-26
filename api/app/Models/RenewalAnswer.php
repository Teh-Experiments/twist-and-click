<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Whether a student of a term that ends goes on in the next one, as a manager marked it. Students don't see it. */
#[Fillable(['term_id', 'user_id', 'going_on', 'reminded_at'])]
#[Hidden(['created_at', 'updated_at'])]
class RenewalAnswer extends Model
{
    protected function casts(): array
    {
        return ['going_on' => 'boolean', 'reminded_at' => 'immutable_datetime'];
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }

    /** @return BelongsTo<User, $this> */
    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
