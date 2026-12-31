<?php

namespace App\Models;

use App\Casts\PlainDate;
use App\Models\Concerns\HasTimes;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * The day, time, length and room a weekly class will have from a date to
 * come. The class itself takes them when that day arrives (App\Support\Schedule\ScheduleChanges).
 */
#[Fillable(['dance_class_id', 'from_date', 'room_id', 'weekday', 'starts_at', 'duration_minutes'])]
#[Hidden(['id', 'dance_class_id', 'created_at', 'updated_at'])]
class ClassScheduleChange extends Model
{
    use HasTimes;

    protected function casts(): array
    {
        return ['from_date' => PlainDate::class, 'weekday' => 'integer', 'duration_minutes' => 'integer'];
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }

    /** @return BelongsTo<Room, $this> */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }
}
