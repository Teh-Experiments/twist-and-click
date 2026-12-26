<?php

namespace App\Support\Attendance;

use App\Models\StudentPause;
use Illuminate\Support\Collection;

/**
 * Who is on a pause on which dates. A student on a pause is not expected at
 * their classes: the class lists, open spots, attendance, runs of weeks and
 * the absence limit all leave those dates out.
 *
 * Pauses are few, so a list asks for those of all its students at once.
 */
class Pauses
{
    /**
     * The pauses of these students, by student id.
     *
     * @param  iterable<int>  $userIds
     * @return Collection<int, Collection<int, StudentPause>>
     */
    public function of(iterable $userIds): Collection
    {
        $ids = collect($userIds)->unique()->values();

        return $ids->isEmpty() ? collect() : StudentPause::query()->whereIn('user_id', $ids)->orderBy('starts_on')->get()->groupBy('user_id');
    }

    /** @return Collection<int, Collection<int, StudentPause>> everybody's, by student id */
    public function all(): Collection
    {
        return $this->of(StudentPause::query()->distinct()->pluck('user_id'));
    }

    /**
     * Is this student on a pause on that date?
     *
     * @param  Collection<int, Collection<int, StudentPause>>  $pauses  From of().
     */
    public static function covers(Collection $pauses, int $userId, string $date): bool
    {
        return (bool) $pauses->get($userId)?->contains(fn (StudentPause $p) => $p->covers($date));
    }

    /** The pause a student is on that day, if any. */
    public function on(int $userId, string $date): ?StudentPause
    {
        return StudentPause::query()->where('user_id', $userId)->on($date)->orderBy('starts_on')->first();
    }
}
