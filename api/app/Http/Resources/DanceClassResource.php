<?php

namespace App\Http\Resources;

use App\Models\DanceClass;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A weekly class as managers edit it, with what it is of, where it is and
 * the change of day, time or room that is on its way, if there is one.
 *
 * @mixin DanceClass
 */
class DanceClassResource extends JsonResource
{
    /** What it reads. */
    public const WITH = ['discipline', 'level', 'room', 'teachers', 'scheduleChange.room'];

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $discipline = $this->discipline;

        return [
            'id' => $this->id,
            'discipline_id' => $this->discipline_id,
            'level_id' => $this->level_id,
            'room_id' => $this->room_id,
            'weekday' => $this->weekday,
            'starts_at' => $this->starts_at,
            'duration_minutes' => $this->duration_minutes,
            // The old free-text name, while the class has no teacher accounts.
            'teacher_name' => $this->teacher_name,
            'teachers' => $this->teachers->map(fn ($t) => ['id' => $t->id, 'name' => $t->name])->values()->all(),
            'open_spots_blocked' => $this->open_spots_blocked,
            'active' => $this->active,
            'starts_on' => $this->starts_on?->toDateString(),
            'discipline' => [
                'id' => $discipline->id,
                'name' => $discipline->name,
                'partnered' => $discipline->partnered,
                'active' => $discipline->active,
                'colour' => $discipline->colour,
            ],
            'level' => $this->level,
            'room' => $this->room,
            'schedule_change' => ClassSummary::change($this->resource),
        ];
    }
}
