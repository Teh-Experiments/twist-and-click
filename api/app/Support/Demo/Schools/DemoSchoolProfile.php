<?php

namespace App\Support\Demo\Schools;

use App\Enums\PriceUnit;
use App\Models\DanceClass;
use App\Models\Term;
use Carbon\CarbonImmutable;

/**
 * One of the example schools the demo loader can build: its name and skin,
 * rooms, styles and levels, teachers, weekly timetable, terms, prices and
 * holidays. What every example school shares (a year of history, absences,
 * covered spots, badges, a class with open spots right now) is DemoSchool's.
 *
 * Dates move with today, so a demo built on any day has a term running.
 */
abstract class DemoSchoolProfile
{
    /** The key in DANCE_DEMO_SCHOOL, the wizard and demo:reset --school. */
    abstract public function key(): string;

    abstract public function name(): string;

    /** The id of its skin; without that skin installed, the school wears the default look. */
    abstract public function skin(): string;

    /** @return array<string, int> room name => capacity */
    abstract public function rooms(): array;

    /** @return array<string, array{0: bool, 1: list<string>}> style => [partnered, levels from the first] */
    abstract public function disciplines(): array;

    /** @return list<string> first names */
    abstract public function teachers(): array;

    /** The teacher whose classes a teacher who can log in takes over. */
    abstract public function loginTeacher(): string;

    /** First name of the public demo's manager account. */
    abstract public function managerName(): string;

    /**
     * The weekly timetable.
     *
     * @return list<array{0: string, 1: string, 2: string, 3: int, 4: string, 5: int, 6: list<string>}>
     *                                                                                                  [style, level, room, weekday (1 = Monday), start, minutes, teachers]
     */
    abstract public function timetable(): array;

    /** @return list<string> full names of the made-up students */
    abstract public function studentNames(): array;

    /**
     * Sets a term's prices: its options, the classes' own prices and any bundles.
     *
     * @param  list<DanceClass>  $classes  in timetable order
     */
    abstract public function priceTerm(Term $term, array $classes): void;

    /**
     * Where each term starts in a school year, in order: month, day, name.
     * Each term runs until the day before the next one starts.
     *
     * @return list<array{0: int, 1: int, 2: string}>
     */
    abstract protected function termStarts(): array;

    /**
     * The class that starts in a few hours with open spots: [style, level, teachers].
     *
     * @return array{0: string, 1: string, 2: list<string>}
     */
    abstract public function openSpotsClass(): array;

    /**
     * Whether each student takes classes near their own level, as many as they
     * want. A small school just fills its classes.
     */
    public function enrolsByLevel(): bool
    {
        return true;
    }

    /** @return list<string> levels where anyone can go, whatever they know */
    public function openLevels(): array
    {
        return [];
    }

    /** The price option one student in four pays instead of the default (paying at once), if any. */
    public function payAtOnce(): ?PriceUnit
    {
        return null;
    }

    /**
     * The colours the school already uses for its styles, if any; the others
     * get the app's automatic colour.
     *
     * @return array<string, string> style => #rrggbb
     */
    public function disciplineColours(): array
    {
        return [];
    }

    /**
     * The school's events around today (see DemoSchoolEvents).
     *
     * @return list<array<string, mixed>>
     */
    public function events(CarbonImmutable $today): array
    {
        return [];
    }

    /** A room for the open-spots class when every room is busy then. */
    public function spareRoom(): string
    {
        return 'Sala extra';
    }

    /**
     * Holidays as [name, first day, last day], from today's school year.
     *
     * @return list<array{0: string, 1: CarbonImmutable, 2: CarbonImmutable}>
     */
    public function holidays(CarbonImmutable $today): array
    {
        return [];
    }

    /**
     * $count made-up full names, different every one, the same every time.
     *
     * @return list<string>
     */
    protected function madeUpNames(int $count, int $seed): array
    {
        $first = [
            'Lucía', 'Hugo', 'Martina', 'Pablo', 'Sofía', 'Daniel', 'Julia', 'Álvaro', 'Paula', 'Mario',
            'Carmen', 'Javier', 'Elena', 'Diego', 'Irene', 'Sergio', 'Laura', 'Adrián', 'Nerea', 'Raúl',
            'Claudia', 'Marcos', 'Alba', 'Iván', 'Noa', 'Leo', 'Vega', 'Bruno', 'Olivia', 'Gael',
            'Candela', 'Íker', 'Aitana', 'Unai', 'Valeria', 'Rubén', 'Lola', 'Marco', 'Inés', 'Óscar',
            'Jimena', 'Teo', 'Blanca', 'Nicolás', 'Carla', 'Samuel', 'Ainhoa', 'Gonzalo', 'Mía', 'Héctor',
            'Emma', 'Rodrigo', 'Lara', 'Izan', 'Zoe', 'Asier', 'Sara', 'Eric', 'Ana', 'Jon',
        ];
        $last = [
            'Martín', 'García', 'López', 'Sánchez', 'Romero', 'Torres', 'Navarro', 'Ruiz', 'Díaz', 'Moreno',
            'Gil', 'Ortega', 'Castro', 'Ramos', 'Vega', 'Molina', 'Herrera', 'Blanco', 'Iglesias', 'Medina',
            'Rubio', 'Prieto', 'Serrano', 'Cano', 'Domínguez', 'Vázquez', 'Ramírez', 'Gómez', 'Fernández', 'Pérez',
            'Suárez', 'Delgado', 'Morales', 'Ortiz', 'Marín', 'Núñez', 'Sanz', 'Iglesia', 'Garrido', 'Cortés',
            'Lozano', 'Guerrero', 'Calvo', 'Méndez', 'Campos', 'Vidal', 'Arias', 'Fuentes', 'Carmona', 'Pascual',
        ];
        $names = [];
        for ($i = 0; count($names) < $count; $i++) {
            $name = $first[($i * 7 + $seed) % count($first)].' '.$last[($i * 13 + $seed * 3) % count($last)];
            $names[$name] = true;
        }

        return array_keys($names);
    }

    /** Whether a term's start moves back to that week's Monday. */
    protected function startsOnMonday(): bool
    {
        return false;
    }

    /**
     * Three terms before today's, today's and the next, the oldest first.
     *
     * @return list<array{name: string, starts_on: CarbonImmutable, ends_on: CarbonImmutable}>
     */
    public function terms(CarbonImmutable $today): array
    {
        $starts = [];
        for ($year = $today->year - 2; $year <= $today->year + 1; $year++) {
            foreach ($this->termStarts() as [$month, $day, $name]) {
                $start = CarbonImmutable::create($year, $month, $day, 0, 0, 0, $today->timezone);
                if ($this->startsOnMonday()) {
                    $start = $start->startOfWeek(CarbonImmutable::MONDAY);
                }
                $starts[] = ['name' => $name, 'starts_on' => $start];
            }
        }
        usort($starts, fn ($a, $b) => $a['starts_on'] <=> $b['starts_on']);

        $terms = [];
        for ($i = 0; $i < count($starts) - 1; $i++) {
            $start = $starts[$i]['starts_on'];
            $schoolYear = $start->month >= 9 ? $start->year : $start->year - 1;
            $terms[] = [
                'name' => strtr($starts[$i]['name'], ['{year}' => (string) $start->year, '{course}' => $schoolYear.'/'.substr((string) ($schoolYear + 1), 2)]),
                'starts_on' => $start,
                'ends_on' => $starts[$i + 1]['starts_on']->subDay(),
            ];
        }
        $now = collect($terms)->search(fn ($t) => $t['starts_on']->startOfDay() <= $today && $today <= $t['ends_on']->endOfDay());

        return array_slice($terms, $now - 3, 5);
    }
}
