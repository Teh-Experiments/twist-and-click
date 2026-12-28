<?php

namespace App\Support\Enrolment;

use App\Models\ClassLimit;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Term;
use Illuminate\Support\Collection;

/**
 * How many students each class takes in a term: the number managers set for it
 * there, or else its room's capacity. It says when a class is full and how far
 * over it is; managers can enrol more people all the same.
 */
class ClassLimits
{
    /**
     * @param  Collection<int, DanceClass>  $classes  with their rooms
     * @return array<int, int|null> by class id; null for one that takes any number
     */
    public function of(Term $term, Collection $classes): array
    {
        $own = $this->own($term);

        return $classes->mapWithKeys(fn (DanceClass $c) => [$c->id => $own[$c->id] ?? $c->room->capacity])->all();
    }

    /**
     * How many people one date takes: the class's own number, or else what its
     * room holds. Moved to another room for the day, never more than fit there.
     */
    public function on(ClassSession $session): ?int
    {
        $own = $this->own($session->term)[$session->dance_class_id] ?? null;
        $room = $session->place();
        if ($own === null || $room->capacity === null || $room->is($session->danceClass->room)) {
            return $own ?? $room->capacity;
        }

        return min($own, $room->capacity);
    }

    /**
     * The classes of a term with their own number, if they have one. Without
     * a term, what the form of a new one starts with: the active classes, as
     * the latest term has them.
     *
     * @return Collection<int, array{class: DanceClass, max_students: int|null}>
     */
    public function listed(?Term $term): Collection
    {
        $own = $this->own($term ?? Term::query()->orderByDesc('starts_on')->first());

        return TermClasses::of($term, $term ? array_keys($own) : [])
            ->map(fn (DanceClass $c) => ['class' => $c, 'max_students' => $own[$c->id] ?? null]);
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

    public function copy(Term $from, Term $to): void
    {
        foreach ($this->own($from) as $class => $max) {
            ClassLimit::query()->create(['term_id' => $to->id, 'dance_class_id' => $class, 'max_students' => $max]);
        }
    }

    /** @return array<int, int> by class id */
    private function own(?Term $term): array
    {
        return $term ? ClassLimit::query()->where('term_id', $term->id)->pluck('max_students', 'dance_class_id')->all() : [];
    }
}
