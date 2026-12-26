<?php

namespace App\Enums;

/** A student's role in a partnered class. */
enum DanceRole: string
{
    case Leader = 'leader';
    case Follower = 'follower';
    /** Can dance either role. */
    case Both = 'both';

    /** Can the two dance together as a couple? One leads and the other follows. */
    public function fits(self $other): bool
    {
        return $this === self::Both || $other === self::Both || $this !== $other;
    }

    /** The role a partner takes: the opposite one, or either. */
    public function partner(): self
    {
        return match ($this) {
            self::Leader => self::Follower,
            self::Follower => self::Leader,
            self::Both => self::Both,
        };
    }
}
