<?php

namespace App\Support\Attendance;

use JsonSerializable;

/**
 * One class date in numbers: how many are enrolled, absent, covering an open
 * spot, visiting and coming, and the role it is short of, if any.
 */
final readonly class RosterCounts implements JsonSerializable
{
    /** @param  array{role: 'leader'|'follower', count: int}|null  $missing */
    public function __construct(
        public RoleCount $enrolled,
        public RoleCount $absent,
        /** Of the absent, how many gave notice after the deadline or none at all. */
        public int $late,
        /** Students of other classes covering an open spot, in the role they took. */
        public RoleCount $claimed,
        /** People without an account who come to this date only. */
        public int $visitors,
        /** Those enrolled who are not absent, those covering and the visitors. */
        public RoleCount $coming,
        public ?array $missing,
        /**
         * The same without those who took an open spot themselves, whoever the school added by hand and the visitors included.
         *
         * @var array{role: 'leader'|'follower', count: int}|null
         */
        public ?array $missingAtFirst,
    ) {}

    /**
     * Whether so many are missing that the school offers the spots. Those already
     * taken count too, so the last ones stay open once the first has gone.
     */
    public function missingFrom(int $minimum): bool
    {
        return $this->missing !== null && ($this->missing['count'] >= $minimum
            || ($this->missingAtFirst !== null && $this->missingAtFirst['role'] === $this->missing['role'] && $this->missingAtFirst['count'] >= $minimum));
    }

    /** @return array<string, mixed> */
    public function jsonSerialize(): array
    {
        return [
            'enrolled' => $this->enrolled,
            'absent' => [...get_object_vars($this->absent), 'late' => $this->late],
            'claimed' => ['leader' => $this->claimed->leader, 'follower' => $this->claimed->follower, 'total' => $this->claimed->total],
            'visitors' => $this->visitors,
            'coming' => $this->coming,
            'missing' => $this->missing,
        ];
    }
}
