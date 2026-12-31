<?php

namespace App\Models;

use App\Casts\PlainDate;
use App\Enums\CancelReason;
use App\Enums\SessionStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Collection;

/**
 * One class on one date. What a date is, it keeps in four ways:
 *
 * - starts_at and ends_at are always the truth: SessionScheduler writes them
 *   for the dates to come and never touches one that has started.
 * - room_id is empty when it is the class's room of now: read place().
 * - kept_level_id, teachers_kept: what the class was on a date already held,
 *   written just before the class changes (HeldDates). Empty: as it is now.
 * - own_starts_at, own_duration_minutes, own_room_id, own_teacher_name and
 *   ownTeachers: what a manager changed for that date alone.
 *
 * @property-read DanceClass $danceClass the class AS IT WAS ON THIS DATE, a copy when that is not how it is now (getRelationValue). Queries and toArray() see the class of now.
 */
#[Fillable([
    'dance_class_id', 'term_id', 'date', 'starts_at', 'ends_at',
    'status', 'cancel_reason', 'holiday_id', 'open_spots_blocked', 'room_id',
    'own_starts_at', 'own_duration_minutes', 'own_room_id', 'own_teacher_name',
])]
#[Hidden(['created_at', 'updated_at'])]
class ClassSession extends Model
{
    /** What a date has of its own: see place(), teachersThatDay() and asHeld(). */
    protected $with = ['room', 'ownTeachers', 'keptLevel.discipline'];

    protected $attributes = ['status' => 'scheduled', 'open_spots_blocked' => false, 'teachers_kept' => false];

    /** @var array{0: DanceClass, 1: DanceClass}|null the class as it is now, and as it was on this date */
    private ?array $held = null;

    protected function casts(): array
    {
        return [
            'date' => PlainDate::class,
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'status' => SessionStatus::class,
            'cancel_reason' => CancelReason::class,
            'open_spots_blocked' => 'boolean',
            'own_duration_minutes' => 'integer',
            'own_room_id' => 'integer',
            'teachers_kept' => 'boolean',
        ];
    }

    /**
     * The dates of these enrolments: of their classes, in their terms, from
     * their first day to their last. $also adds other dates by id, such as
     * those where the student covers an open spot.
     *
     * @param  Builder<self>  $query
     * @param  Collection<int, Enrolment>  $enrolments
     * @param  Collection<int, int>|null  $also
     */
    public function scopeOfEnrolments(Builder $query, Collection $enrolments, ?Collection $also = null): void
    {
        $query->where(function (Builder $q) use ($enrolments, $also) {
            $q->whereIn('id', $also ?? []);
            foreach ($enrolments as $e) {
                $q->orWhere(fn (Builder $w) => $w->where('dance_class_id', $e->dance_class_id)->where('term_id', $e->term_id)
                    ->when($e->starts_on, fn (Builder $d) => $d->where('date', '>=', $e->starts_on->toDateString()))
                    ->when($e->ends_on, fn (Builder $d) => $d->where('date', '<=', $e->ends_on->toDateString())));
            }
        });
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }

    /**
     * $session->danceClass is the class as it was that day, wherever it is
     * read: a date already held keeps the level, style and teachers it had.
     *
     * @param  string  $key
     */
    public function getRelationValue($key): mixed
    {
        $value = parent::getRelationValue($key);
        if ($key !== 'danceClass' || ! $value instanceof DanceClass) {
            return $value;
        }
        // The same copy each time, so what is loaded on it stays.
        if ($this->held === null || $this->held[0] !== $value) {
            $this->held = [$value, $this->asHeld($value)];
        }

        return $this->held[1];
    }

    /** This class with what this date kept of it (HeldDates); the class itself when that is nothing. */
    public function asHeld(DanceClass $class): DanceClass
    {
        $level = $this->hasAttribute('kept_level_id') && $this->kept_level_id !== null ? $this->keptLevel : null;
        $teachers = $this->hasAttribute('teachers_kept') && $this->teachers_kept;
        if ($level === null && ! $teachers) {
            return $class;
        }
        $was = clone $class;
        if ($level !== null) {
            $was->forceFill(['level_id' => $level->id, 'discipline_id' => $level->discipline_id])
                ->setRelation('level', $level)->setRelation('discipline', $level->discipline);
        }
        if ($teachers) {
            $was->forceFill(['teacher_name' => $this->own_teacher_name])->setRelation('teachers', $this->ownTeachers);
        }

        // Nothing to save: it is the class of another day.
        return $was->syncOriginal();
    }

    /** @return BelongsTo<Level, $this> */
    public function keptLevel(): BelongsTo
    {
        return $this->belongsTo(Level::class, 'kept_level_id');
    }

    /**
     * The room on this date when it is not the class's own now (the class
     * changes room, or did): see place().
     *
     * @return BelongsTo<Room, $this>
     */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /** This date alone has another time, length or room than its class. */
    public function hasOwnTimes(): bool
    {
        return $this->own_starts_at !== null || $this->own_duration_minutes !== null || $this->own_room_id !== null;
    }

    /**
     * The dates with a time, length or room of their own.
     *
     * @param  Builder<self>  $query
     */
    public function scopeMoved(Builder $query): void
    {
        $query->where(fn ($q) => $q->whereNotNull('own_starts_at')->orWhereNotNull('own_duration_minutes')->orWhereNotNull('own_room_id'));
    }

    /**
     * The dates their room is kept for: the ones that take place, and the ones
     * a holiday cancels, which are back on when it is moved or deleted.
     *
     * @param  Builder<self>  $query
     */
    public function scopeKeepsRoom(Builder $query): void
    {
        $query->where(fn ($q) => $q->where('status', SessionStatus::Scheduled)->orWhere('cancel_reason', CancelReason::Holiday));
    }

    /**
     * The other classes that take place at the hour of this one, or of part of it.
     *
     * @param  Builder<self>  $query
     */
    public function scopeAtTheHourOf(Builder $query, self $session): void
    {
        $query->whereKeyNot($session->id)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '<', $session->ends_at)->where('ends_at', '>', $session->starts_at);
    }

    /** Where it is held. */
    public function place(): Room
    {
        return ($this->room_id === null ? null : $this->room) ?? $this->danceClass->room;
    }

    /**
     * The teacher accounts of this date alone, when it is not the class's
     * own who teach it: see teachersThatDay().
     *
     * @return BelongsToMany<User, $this>
     */
    public function ownTeachers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'class_session_teacher')
            ->select(['users.id', 'users.name'])
            ->orderBy('users.name');
    }

    /** Its teachers are not the class's of now: someone else taught this date alone, or the class has changed them since. */
    public function hasOwnTeachers(): bool
    {
        return $this->teachers_kept || $this->own_teacher_name !== null || $this->ownTeachers->isNotEmpty();
    }

    /**
     * The teacher accounts of this date: its own, or those of its class.
     *
     * @return Collection<int, User>
     */
    public function teachersThatDay(): Collection
    {
        return ($this->hasOwnTeachers() ? $this->ownTeachers : $this->danceClass->teachers)->toBase();
    }

    public function isTaughtBy(User $teacher): bool
    {
        return $this->teachersThatDay()->contains('id', $teacher->id);
    }

    /** Who teaches this date, as shown. */
    public function teacherLabel(): ?string
    {
        return $this->hasOwnTeachers()
            ? $this->ownTeachers->pluck('name')->push($this->own_teacher_name)->filter()->join(', ')
            : $this->danceClass->teacherLabel();
    }

    /**
     * The dates a teacher teaches: those of their classes that nobody else
     * takes over, and those they take over themselves.
     *
     * @param  Builder<self>  $query
     */
    public function scopeTaughtBy(Builder $query, User $teacher): void
    {
        $query->where(fn (Builder $q) => $q
            ->whereHas('ownTeachers', fn ($t) => $t->whereKey($teacher->id))
            ->orWhere(fn (Builder $usual) => $usual->where('teachers_kept', false)->whereNull('own_teacher_name')->whereDoesntHave('ownTeachers')
                ->whereHas('danceClass.teachers', fn ($t) => $t->whereKey($teacher->id))));
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }

    /** @return BelongsTo<Holiday, $this> */
    public function holiday(): BelongsTo
    {
        return $this->belongsTo(Holiday::class);
    }

    /** @return HasMany<Absence, $this> */
    public function absences(): HasMany
    {
        return $this->hasMany(Absence::class);
    }

    /** @return HasMany<SpotClaim, $this> */
    public function spotClaims(): HasMany
    {
        return $this->hasMany(SpotClaim::class);
    }

    /** @return HasMany<SessionVisitor, $this> */
    public function visitors(): HasMany
    {
        return $this->hasMany(SessionVisitor::class);
    }
}
