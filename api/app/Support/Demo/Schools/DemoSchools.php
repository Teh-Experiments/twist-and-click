<?php

namespace App\Support\Demo\Schools;

use InvalidArgumentException;

/** The example schools the demo can load, by key. */
final class DemoSchools
{
    public const DEFAULT = 'swingeando';

    /** @return array<string, class-string<DemoSchoolProfile>> */
    public static function all(): array
    {
        return ['swingeando' => Swingeando::class, 'bosque' => BosqueSwing::class, 'cabaret' => CabaretSwing::class];
    }

    /** @return list<string> */
    public static function keys(): array
    {
        return array_keys(self::all());
    }

    /** The school for a key; the default for none. */
    public static function get(?string $key): DemoSchoolProfile
    {
        $class = self::all()[$key ?: self::DEFAULT] ?? throw new InvalidArgumentException("Unknown demo school \"{$key}\". Known: ".implode(', ', self::keys()).'.');

        return new $class;
    }

    /** The school this install's demo uses (DANCE_DEMO_SCHOOL). */
    public static function configured(): DemoSchoolProfile
    {
        return self::get(config('dance.demo_school'));
    }
}
