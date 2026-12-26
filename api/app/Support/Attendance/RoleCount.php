<?php

namespace App\Support\Attendance;

use App\Enums\DanceRole;

/**
 * How many people, by role. Those without one (classes without partner
 * roles) are only in the total.
 */
final readonly class RoleCount
{
    public function __construct(
        public int $leader = 0,
        public int $follower = 0,
        /** Can dance either role: they fill whichever is short. */
        public int $both = 0,
        public int $total = 0,
    ) {}

    /** @param  iterable<?DanceRole>  $roles  one per person */
    public static function of(iterable $roles): self
    {
        $n = ['leader' => 0, 'follower' => 0, 'both' => 0, 'total' => 0];
        foreach ($roles as $role) {
            $n['total']++;
            if ($role !== null) {
                $n[$role->value]++;
            }
        }

        return new self(...$n);
    }

    public function plus(self $other): self
    {
        return new self($this->leader + $other->leader, $this->follower + $other->follower, $this->both + $other->both, $this->total + $other->total);
    }

    /**
     * The role with too few for everyone to have a partner, and by how many.
     *
     * @return array{role: 'leader'|'follower', count: int}|null
     */
    public function missing(): ?array
    {
        $gap = abs($this->leader - $this->follower) - $this->both;

        return $gap > 0 ? ['role' => $this->leader < $this->follower ? 'leader' : 'follower', 'count' => $gap] : null;
    }
}
