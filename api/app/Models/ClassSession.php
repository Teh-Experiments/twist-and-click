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

/** One class on one date. */
#[Fillable([
    'dance_class_id', 'term_id', 'date', 'starts_at', 'ends_at',
    'status', 'cancel_reason', 'holiday_id', 'open_spots_blocked', 'room_id',
    'own_starts_at', 'own_duration_minutes', 'own_room_id', 'own_teacher_name',
])]
#[Hidden(['created_at', 'updated_at'])]
class ClassSession extends Model
{
    /** What a date has of its own: see place() and teachersThatDay(). */
    protected $with = ['room', 'ownTeachers'];

    protected $attributes = ['status' => 'scheduled', 'open_spots_blocked' => false];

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

    /** Someone else teaches this date alone. */
    public function hasOwnTeachers(): bool
    {
        return $this->own_teacher_name !== null || $this->ownTeachers->isNotEmpty();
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
            ->orWhere(fn (Builder $usual) => $usual->whereNull('own_teacher_name')->whereDoesntHave('ownTeachers')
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
