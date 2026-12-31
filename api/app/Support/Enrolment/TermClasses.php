<?php

namespace App\Support\Enrolment;

use App\Models\DanceClass;
use App\Models\Term;
use App\Support\Schedule\TermTimes;
use Illuminate\Support\Collection;

/** The classes a manager sets something for in a term, such as their prices or how many students they take. */
class TermClasses
{
    /**
     * The active ones, those with dates in the term and those with something
     * set there already, by discipline, level and the day they have then.
     *
     * @param  iterable<int>  $set  ids of the classes with something set
     * @return Collection<int, DanceClass>
     */
    public static function of(?Term $term, iterable $set): Collection
    {
        $slot = fn (DanceClass $c) => $term ? app(TermTimes::class)->slot($c, $term) : [$c->weekday, $c->starts_at];

        return DanceClass::query()->with(['discipline', 'level', 'room', 'scheduleChange.room'])
            ->where(fn ($q) => $q->where('active', true)
                ->when($term, fn ($q) => $q->orWhereHas('sessions', fn ($s) => $s->where('term_id', $term->id)))
                ->orWhereIn('id', $set))
            ->get()->toBase()
            ->sortBy(fn (DanceClass $c) => [$c->discipline->name, $c->level->position, ...$slot($c)])
            ->values();
    }
}
