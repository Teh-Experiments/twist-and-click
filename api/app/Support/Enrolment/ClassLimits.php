<?php

namespace App\Support\Enrolment;

use App\Models\ClassLimit;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Room;
use App\Models\Term;
use App\Support\Schedule\PastTimes;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection as Models;
use Illuminate\Support\Collection;

/**
 * How many students each class takes in a term: the number managers set for it
 * there, or else the capacity of the room it is in then. It says when a class is full and how far
 * over it is; managers can enrol more people all the same.
 */
class ClassLimits
{
    public function __construct(private readonly SessionScheduler $scheduler, private readonly PastTimes $past) {}

    /**
     * @param  Collection<int, DanceClass>  $classes
     * @return array<int, int|null> by class id; null for one that takes any number
     */
    public function of(Term $term, Collection $classes): array
    {
        $own = $this->own($term);
        (new Models($classes->all()))->loadMissing(['room', 'scheduleChange.room']);

        return $classes->mapWithKeys(fn (DanceClass $c) => [$c->id => $own[$c->id] ?? $this->room($c, $term)->capacity])->all();
    }

    /**
     * How many people one date takes: the class's own number, or else what its
     * room holds. Moved to another room for the day, never more than fit there.
     */
    public function on(ClassSession $session): ?int
    {
        $own = $this->own($session->term)[$session->dance_class_id] ?? null;
        $room = $session->place();
        if ($own === null || $room->capacity === null || $session->own_room_id === null) {
            return $own ?? $room->capacity;
        }

        return min($own, $room->capacity);
    }

    /**
     * The classes of a term with their own number, if they have one. Without
     * a term, what the form of a new one starts with: the active classes, as
     * the latest term has them. The capacity is their room's.
     *
     * @return Collection<int, array{class: DanceClass, capacity: int|null, max_students: int|null}>
     */
    public function listed(?Term $term): Collection
    {
        $latest = $term === null ? $this->latest() : null;
        $own = $this->own($term ?? $latest);
        $classes = TermClasses::of($term, $term ? array_keys($own) : []);
        (new Models($classes->all()))->loadMissing('scheduleChange.room');

        return $classes->map(fn (DanceClass $c) => [
            'class' => $c,
            'capacity' => ($term ? $this->room($c, $term) : $this->roomFrom($c, $latest?->ends_on->addDay()))->capacity,
            'max_students' => $own[$c->id] ?? null,
        ]);
    }

    /** The room a class has in a term: one it moves to by then, or the one it had if the term is over. */
    private function room(DanceClass $class, Term $term): Room
    {
        return $term->ends_on->lessThan($this->scheduler->today()) ? $this->past->of($class, $term)->room : $this->roomFrom($class, $term->starts_on);
    }

    /** The room it has that day, or today if that is later. */
    private function roomFrom(DanceClass $class, ?CarbonImmutable $day): Room
    {
        $today = $this->scheduler->today();

        return $class->timesOn($day?->greaterThan($today) ? $day : $today)->room;
    }

    /** The term a new one takes its numbers from. */
    private function latest(?Term $new = null): ?Term
    {
        return Term::query()->when($new, fn ($q) => $q->whereKeyNot($new->id))->orderByDesc('starts_on')->first();
    }

    /**
     * Changes only the classes given; null goes back to the room's capacity.
     *
     * @param  list<array{dance_class_id: int, max_students: int|null}>  $limits
     */
    public function save(Term $term, array $limits): void
    {
        // Another manager may have deleted one while the form was open.
        $there = DanceClass::query()->whereIn('id', array_column($limits, 'dance_class_id'))->pluck('id')->flip();
        foreach ($limits as ['dance_class_id' => $class, 'max_students' => $max]) {
            $key = ['term_id' => $term->id, 'dance_class_id' => $class];
            if ($max === null) {
                ClassLimit::query()->where($key)->delete();
            } elseif ($there->has($class)) {
                ClassLimit::query()->updateOrCreate($key, ['max_students' => $max]);
            }
        }
    }

    /** A new term starts with what its form shows: the active classes, as the latest term has them. */
    public function start(Term $new): void
    {
        $own = $this->own($this->latest($new));
        foreach (DanceClass::query()->where('active', true)->whereIn('id', array_keys($own))->pluck('id') as $class) {
            ClassLimit::query()->create(['term_id' => $new->id, 'dance_class_id' => $class, 'max_students' => $own[$class]]);
        }
    }

    /** @return array<int, int> by class id */
    private function own(?Term $term): array
    {
        return $term ? ClassLimit::query()->where('term_id', $term->id)->pluck('max_students', 'dance_class_id')->all() : [];
    }
}
