<?php

namespace App\Support\Waitlist;

use App\Enums\DanceRole;
use App\Models\Term;

/**
 * The places of one class in one term: how many it takes (see ClassLimits),
 * and who has one.
 *
 * In a partnered class each role has half of them (one more if it takes an
 * odd number). With 10 followers and 8 leaders in a class for 20, a leader can
 * still join and a follower has to wait. Whoever dances both roles takes
 * a place of the side that has one.
 *
 * Some of them are only expected: they go on from the old term, as far as the
 * school knows, and are not enrolled in this one yet.
 */
final readonly class TermPlaces
{
    /**
     * @param  array<int, DanceRole|null>  $people  the role of whoever has a place, by student id
     * @param  list<int>  $expected  the ids of those not enrolled yet
     */
    public function __construct(public Term $term, public ?int $capacity, public bool $partnered, public array $people, public array $expected = []) {}

    /** Places left; null in a class without a limit, which is never full. */
    public function free(): ?int
    {
        return $this->capacity === null ? null : max(0, $this->capacity - count($this->people));
    }

    /** Places left for someone of this role; null in a class without a limit. */
    public function freeFor(?DanceRole $role): ?int
    {
        if ($this->capacity === null || ! $this->partnered || $role === null || $role === DanceRole::Both) {
            return $this->free();
        }

        return min($this->free(), max(0, intdiv($this->capacity + 1, 2) - $this->dancing($role)));
    }

    /** @return list<DanceRole> the roles of a partnered class with no place left */
    public function fullFor(): array
    {
        return $this->partnered ? array_values(array_filter(DanceRole::cases(), fn (DanceRole $r) => $this->freeFor($r) === 0)) : [];
    }

    public function has(int $studentId): bool
    {
        return array_key_exists($studentId, $this->people);
    }

    public function hasEnrolled(int $studentId): bool
    {
        return $this->has($studentId) && ! in_array($studentId, $this->expected, true);
    }

    /** Whether one more of this role leaves leaders and followers no further apart than by one. */
    public function suits(?DanceRole $role): bool
    {
        if ($role === null || $role === DanceRole::Both) {
            return true;
        }

        return $this->dancing($role) <= $this->dancing($role->partner()) + $this->dancing(DanceRole::Both);
    }

    private function dancing(DanceRole $role): int
    {
        return count(array_filter($this->people, fn (?DanceRole $r) => $r === $role));
    }
}
