<?php

namespace App\Models;

use App\Casts\PlainDate;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A stretch of dates a student is away for a reason the school accepts, such
 * as an injury or a long trip. Their classes on those dates are not expected
 * of them: they are off the class list, their spot opens, and nothing counts
 * for or against them (runs of weeks, the absence limit, attendance).
 */
#[Fillable(['user_id', 'starts_on', 'ends_on', 'reason', 'created_by'])]
#[Hidden(['created_at', 'updated_at', 'created_by'])]
class StudentPause extends Model
{
    protected function casts(): array
    {
        return ['starts_on' => PlainDate::class, 'ends_on' => PlainDate::class];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function covers(CarbonImmutable|string $date): bool
    {
        $day = $date instanceof CarbonImmutable ? $date->toDateString() : substr($date, 0, 10);

        return $this->starts_on->toDateString() <= $day && ($this->ends_on === null || $this->ends_on->toDateString() >= $day);
    }

    /**
     * Pauses in force on a date.
     *
     * @param  Builder<StudentPause>  $query
     */
    public function scopeOn(Builder $query, string $date): void
    {
        $query->where('starts_on', '<=', $date)->where(fn ($q) => $q->whereNull('ends_on')->orWhere('ends_on', '>=', $date));
    }

    /** @return array<string, mixed> */
    public function toSummary(): array
    {
        return [
            'id' => $this->id,
            'starts_on' => $this->starts_on->toDateString(),
            'ends_on' => $this->ends_on?->toDateString(),
            'reason' => $this->reason,
        ];
    }
}
