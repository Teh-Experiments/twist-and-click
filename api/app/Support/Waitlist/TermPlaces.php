<?php

namespace App\Support\Waitlist;

use App\Enums\DanceRole;
use App\Models\Term;

/** The places of one class in one term: how many the room has, and who has one. */
final readonly class TermPlaces
{
    /** @param  array<int, DanceRole|null>  $people  the role of whoever has a place, by student id */
    public function __construct(public Term $term, public ?int $capacity, public array $people) {}

    /** Places left; null in a room without a capacity, which is never full. */
    public function free(): ?int
    {
        return $this->capacity === null ? null : max(0, $this->capacity - count($this->people));
    }

    public function full(): bool
    {
        return $this->free() === 0;
    }

    public function has(int $studentId): bool
    {
        return array_key_exists($studentId, $this->people);
    }

    /** Whether one more of this role leaves leaders and followers no further apart than by one. */
    public function suits(?DanceRole $role): bool
    {
        if ($role === null || $role === DanceRole::Both) {
            return true;
        }
        $of = fn (DanceRole $r) => count(array_filter($this->people, fn (?DanceRole $p) => $p === $r));

        return $of($role) <= $of($role->partner()) + $of(DanceRole::Both);
    }
}
