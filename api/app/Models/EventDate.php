<?php

namespace App\Models;

use App\Casts\PlainDate;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One date of an event: a day, or a run of days (ends_on), with optional
 * times in the school's time zone. An end time before the start time is
 * after midnight, on the next day.
 */
#[Fillable(['event_id', 'starts_on', 'ends_on', 'starts_at', 'ends_at', 'note', 'cancelled'])]
#[Hidden(['event_id', 'created_at', 'updated_at'])]
class EventDate extends Model
{
    protected function casts(): array
    {
        return ['starts_on' => PlainDate::class, 'ends_on' => PlainDate::class, 'cancelled' => 'boolean'];
    }

    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /** The last day it covers. */
    public function lastDay(): string
    {
        return ($this->ends_on ?? $this->starts_on)->toDateString();
    }

    /** Is it over? The day after its last one, or later if it goes on past midnight. */
    public function over(string $today, string $timezone): bool
    {
        if ($this->lastDay() >= $today) {
            return false;
        }
        $times = $this->instants($timezone);

        return $times === null || $times[1]->isPast();
    }

    /**
     * When it starts and ends, as instants; null for a date with no times.
     * Without an end time it lasts two hours.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}|null
     */
    public function instants(string $timezone): ?array
    {
        if ($this->starts_at === null) {
            return null;
        }
        $start = CarbonImmutable::parse($this->starts_on->toDateString().' '.$this->starts_at, $timezone);
        if ($this->ends_at === null) {
            return [$start, $start->addHours(2)];
        }
        $end = CarbonImmutable::parse($this->lastDay().' '.$this->ends_at, $timezone);
        if ($end <= $start) {
            $end = $end->addDay();
        }

        return [$start, $end];
    }
}
