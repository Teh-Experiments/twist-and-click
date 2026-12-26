<?php

namespace Tests\Support;

use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Room;
use App\Models\Setting;
use App\Models\Term;

/**
 * The parts nearly every test's school has. What a test does not say is a
 * partnered Lindy hop Beginners class, on Tuesdays at 19:00 for an hour, in
 * the "Big" room. Call SessionScheduler::syncAll() once all is there.
 */
trait MakesSchool
{
    /** @param  array<string, mixed>  $settings */
    protected function makeSchool(array $settings = []): Setting
    {
        return Setting::query()->create($settings + ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en']);
    }

    /** @param  array<string, mixed>  $more */
    protected function makeTerm(string $name, string $from, string $to, string $period = 'monthly', array $more = []): Term
    {
        return Term::query()->create($more + ['name' => $name, 'starts_on' => $from, 'ends_on' => $to, 'period' => $period]);
    }

    /**
     * The discipline, level and room are made the first time they are named.
     *
     * @param  array<string, mixed>  $more
     */
    protected function makeClass(
        string $discipline = 'Lindy hop',
        string $level = 'Beginners',
        int $weekday = 2,
        string $at = '19:00',
        bool $partnered = true,
        int $position = 1,
        string $room = 'Big',
        array $more = [],
    ): DanceClass {
        $of = Discipline::query()->firstOrCreate(['name' => $discipline], ['partnered' => $partnered]);

        return DanceClass::query()->create($more + [
            'discipline_id' => $of->id,
            'level_id' => $of->levels()->firstOrCreate(['name' => $level], ['position' => $position])->id,
            'room_id' => Room::query()->firstOrCreate(['name' => $room])->id,
            'weekday' => $weekday,
            'starts_at' => $at,
            'duration_minutes' => 60,
        ]);
    }
}
