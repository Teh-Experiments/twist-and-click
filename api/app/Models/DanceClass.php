<?php

namespace App\Models;

use App\Casts\PlainDate;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A weekly class: one discipline and level, in one room, on one weekday at one time.
 * Its dated occurrences are ClassSession rows.
 */
#[Fillable([
    'discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at',
    'duration_minutes', 'teacher_name', 'open_spots_blocked', 'active', 'starts_on',
])]
#[Hidden(['created_at', 'updated_at'])]
class DanceClass extends Model
{
    /** Defaults matching the database, so new models have them before a reload. */
    protected $attributes = ['active' => true, 'open_spots_blocked' => false];

    /** Every class is shown with who teaches it. */
    protected $with = ['teachers'];

    protected function casts(): array
    {
        return [
            'weekday' => 'integer',
            'duration_minutes' => 'integer',
            'open_spots_blocked' => 'boolean',
            'active' => 'boolean',
            // Its first day, when it was set to start later than it was added.
            'starts_on' => PlainDate::class,
        ];
    }

    /** @return BelongsTo<Discipline, $this> */
    public function discipline(): BelongsTo
    {
        return $this->belongsTo(Discipline::class);
    }

    /** @return BelongsTo<Level, $this> */
    public function level(): BelongsTo
    {
        return $this->belongsTo(Level::class);
    }

    /** @return BelongsTo<Room, $this> */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /**
     * The teacher accounts of the class: only id and name, which students
     * and teachers see too.
     *
     * @return BelongsToMany<User, $this>
     */
    public function teachers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'class_teacher')
            ->select(['users.id', 'users.name'])
            ->orderBy('users.name');
    }

    /** "Lindy hop Intermediate": its style and level, how lists, messages and emails name it. */
    public function title(string $between = ' '): string
    {
        $this->loadMissing(['discipline', 'level']);

        return $this->discipline->name.$between.$this->level->name;
    }

    /** Who teaches it, as shown: the teacher accounts, or the old free-text name until there are some. */
    public function teacherLabel(): ?string
    {
        $names = $this->teachers->pluck('name');

        return $names->isEmpty() ? $this->teacher_name : $names->join(', ');
    }

    /** @return HasMany<Enrolment, $this> */
    public function enrolments(): HasMany
    {
        return $this->hasMany(Enrolment::class);
    }

    /** @return HasMany<ClassSession, $this> */
    public function sessions(): HasMany
    {
        return $this->hasMany(ClassSession::class);
    }

    /**
     * Its day, time, length and room from a date to come, if they are going to change.
     *
     * @return HasOne<ClassScheduleChange, $this>
     */
    public function scheduleChange(): HasOne
    {
        return $this->hasOne(ClassScheduleChange::class);
    }

    /** Whose day, time and room hold on a date: the class's own, or those of a change that starts by then. */
    public function timesOn(CarbonInterface $date): self|ClassScheduleChange
    {
        $change = $this->scheduleChange;

        return $change && $change->from_date->toDateString() <= $date->toDateString() ? $change : $this;
    }

    /** Start time as minutes after midnight. */
    public function startMinute(): int
    {
        [$h, $m] = array_map('intval', explode(':', $this->starts_at));

        return $h * 60 + $m;
    }

    public function endMinute(): int
    {
        return $this->startMinute() + $this->duration_minutes;
    }
}
