<?php

namespace App\Enums;

/** The kinds of news people choose how to hear about: by notification, by email or both. */
enum NoticeGroup: string
{
    /** Classes cancelled, back on, moved, a holiday, a spot the school gives or takes, who teaches a date. */
    case Classes = 'classes';
    /** A spot opened in a class they asked about. */
    case Spots = 'spots';
    /** Their partner in a class comes or not, requests to be partners, and the bulletin board. */
    case Partner = 'partner';
    /** The school's events. */
    case Events = 'events';
    /** Time to sign up for the next term. */
    case Reminders = 'reminders';
    /** For the managers: a teacher can't take a class. */
    case Teachers = 'teachers';

    /** @return list<self> the ones someone with this role gets */
    public static function for(Role $role): array
    {
        return match ($role) {
            Role::Student => [self::Classes, self::Spots, self::Partner, self::Events, self::Reminders],
            Role::Teacher => [self::Classes],
            Role::Manager => [self::Teachers],
        };
    }

    /** @return array{push: bool, email: bool} for someone who turns notifications on and chooses nothing */
    public function usual(): array
    {
        return match ($this) {
            // Missing one of these costs a trip, or leaves a class without a teacher.
            self::Classes, self::Teachers => ['push' => true, 'email' => true],
            self::Spots, self::Partner, self::Events => ['push' => true, 'email' => false],
            self::Reminders => ['push' => false, 'email' => true],
        };
    }

    /** Whether they can choose not to be told at all. Open spots are switched off class by class. */
    public function canBeOff(): bool
    {
        return in_array($this, [self::Partner, self::Events], true);
    }
}
