<?php

namespace App\Models;

use App\Enums\DanceRole;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student waiting for a place in a weekly class, whatever the term. It goes once they are enrolled. */
#[Fillable(['user_id', 'dance_class_id', 'role', 'when_full', 'by_school'])]
#[Hidden(['updated_at'])]
class WaitlistEntry extends Model
{
    protected function casts(): array
    {
        return [
            'role' => DanceRole::class,
            // False: the class had places when the school put them on the list (too many of their role, say).
            'when_full' => 'boolean',
            'by_school' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }

    /**
     * Of active students, in classes that still run, whoever came first at the top.
     *
     * @param  Builder<self>  $query
     */
    public function scopeWaiting(Builder $query): void
    {
        $query->whereHas('user', fn ($q) => $q->where('active', true))
            ->whereHas('danceClass', fn ($q) => $q->where('active', true))
            ->orderBy('created_at')->orderBy('id');
    }
}
