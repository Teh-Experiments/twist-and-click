<?php

namespace App\Http\Resources;

use App\Models\ClassSession;
use App\Support\Schedule\DateChanges;
use App\Support\Schedule\SchoolClock;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A dated session with its class. Times are given both in UTC and as local
 * wall-clock times in the school's time zone, ready to display.
 *
 * @mixin ClassSession
 */
class SessionResource extends JsonResource
{
    /** What it reads. */
    public const WITH = ['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'];

    /**
     * The same, for a record that has a session.
     *
     * @return list<string>
     */
    public static function withSession(): array
    {
        return array_map(fn (string $relation) => 'session.'.$relation, self::WITH);
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $clock = app(SchoolClock::class);

        return [
            'id' => $this->id,
            'term_id' => $this->term_id,
            'date' => $this->date->toDateString(),
            'start' => $clock->hour($this->starts_at),
            'end' => $clock->hour($this->ends_at),
            'starts_at' => $this->starts_at->toIso8601ZuluString(),
            'ends_at' => $this->ends_at->toIso8601ZuluString(),
            'status' => $this->status->value,
            'cancel_reason' => $this->cancel_reason?->value,
            'holiday' => $this->holiday ? ['id' => $this->holiday->id, 'name' => $this->holiday->name] : null,
            'open_spots_blocked' => $this->open_spots_blocked,
            /**
             * What it is every other week, when only this date has another time or room.
             *
             * @var array{start: string, end: string, duration_minutes: int, room: array{id: int, name: string}}|null
             */
            'usual' => app(DateChanges::class)->usual($this->resource),
            /**
             * When someone else teaches this date alone: who does every other week,
             * and the name of whoever teaches it without an account. Not on a
             * date held before the class changed teachers: who was usual then is not known.
             *
             * @var array{usual: string|null, guest: string|null}|null
             */
            'own_teachers' => $this->hasOwnTeachers() && ! $this->teachers_kept ? ['usual' => $this->danceClass->teacherLabel(), 'guest' => $this->own_teacher_name] : null,
            'class' => ClassSummary::on($this->resource),
        ];
    }
}
