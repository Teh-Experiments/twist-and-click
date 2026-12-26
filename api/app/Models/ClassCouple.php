<?php

namespace App\Models;

use App\Casts\PlainDate;
use App\Models\Concerns\RunsInTerm;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Two students enrolled as a couple in one class for one term, between two
 * dates. Each keeps their own enrolment, role and absences. "unlinked" says
 * that a manager ended it, not that one of them left the class.
 */
#[Fillable(['dance_class_id', 'term_id', 'first_user_id', 'second_user_id', 'starts_on', 'ends_on', 'unlinked'])]
#[Hidden(['created_at', 'updated_at', 'unlinked'])]
class ClassCouple extends Model
{
    use RunsInTerm;

    protected function casts(): array
    {
        return ['starts_on' => PlainDate::class, 'ends_on' => PlainDate::class, 'unlinked' => 'boolean'];
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }

    /** @return BelongsTo<User, $this> */
    public function first(): BelongsTo
    {
        return $this->belongsTo(User::class, 'first_user_id');
    }

    /** @return BelongsTo<User, $this> */
    public function second(): BelongsTo
    {
        return $this->belongsTo(User::class, 'second_user_id');
    }

    /**
     * Couples a student is in.
     *
     * @param  Builder<self>  $query
     */
    public function scopeWithStudent(Builder $query, int $userId): void
    {
        $query->where(fn ($q) => $q->where('first_user_id', $userId)->orWhere('second_user_id', $userId));
    }

    public function has(int $userId): bool
    {
        return $this->first_user_id === $userId || $this->second_user_id === $userId;
    }

    public function partnerIdOf(int $userId): int
    {
        return $this->first_user_id === $userId ? $this->second_user_id : $this->first_user_id;
    }

    /** The other of the two. */
    public function partnerOf(int $userId): User
    {
        return $this->first_user_id === $userId ? $this->second : $this->first;
    }
}
