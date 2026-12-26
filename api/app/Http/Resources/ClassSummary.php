<?php

namespace App\Http\Resources;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Room;
use App\Models\Term;
use App\Support\Schedule\PastTimes;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The short description of a weekly class used inside other responses.
 *
 * @property DanceClass $resource
 */
class ClassSummary extends JsonResource
{
    /** @param  ClassSession|null  $date  one of its dates, to say where and by whom that one is taught */
    public function __construct(DanceClass $class, private readonly ?ClassSession $date = null)
    {
        parent::__construct($class);
    }

    public static function of(DanceClass $class): self
    {
        return new self($class);
    }

    /** With the room and the teachers of one date. */
    public static function on(ClassSession $date): self
    {
        return new self($date->danceClass, $date);
    }

    /** With the day, time and room it had in that term, if the term is over. */
    public static function in(DanceClass $class, Term $term): self
    {
        return new self(app(PastTimes::class)->of($class, $term));
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $class = $this->resource;

        return [
            'id' => $class->id,
            'weekday' => $class->weekday,
            'starts_at' => $class->starts_at,
            'duration_minutes' => $class->duration_minutes,
            // Who teaches it, ready to show (accounts, or the old free-text name).
            'teacher_name' => $this->date ? $this->date->teacherLabel() : $class->teacherLabel(),
            'teachers' => ($this->date?->teachersThatDay() ?? $class->teachers)->map(fn ($t) => ['id' => $t->id, 'name' => $t->name])->values()->all(),
            'active' => $class->active,
            'open_spots_blocked' => $class->open_spots_blocked,
            'discipline' => [
                'id' => $class->discipline->id,
                'name' => $class->discipline->name,
                'partnered' => $class->discipline->partnered,
                'colour' => $class->discipline->colour,
            ],
            'level' => ['id' => $class->level->id, 'name' => $class->level->name, 'position' => $class->level->position],
            'room' => self::room($this->date?->place() ?? $class->room),
        ];
    }

    /**
     * Its day, time and room from a date to come, when they are going to change.
     *
     * @return array{from_date: string, weekday: int, starts_at: string, duration_minutes: int, room: array{id: int, name: string}}|null
     */
    public static function change(DanceClass $class): ?array
    {
        $change = $class->scheduleChange;

        return $change ? [
            'from_date' => $change->from_date->toDateString(),
            'weekday' => $change->weekday,
            'starts_at' => $change->starts_at,
            'duration_minutes' => $change->duration_minutes,
            'room' => self::room($change->room),
        ] : null;
    }

    /** @return array{id: int, name: string} */
    private static function room(Room $room): array
    {
        return ['id' => $room->id, 'name' => $room->name];
    }
}
