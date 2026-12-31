<?php

namespace App\Support\Demo\Schools;

use App\Enums\PriceUnit;
use App\Enums\TermPeriod;
use App\Models\Term;
use App\Support\Demo\DemoSchoolEvents;
use Carbon\CarbonImmutable;

/**
 * Bosque Swing, a made-up school: a small one with Lindy Hop, Solo Jazz and
 * Balboa from Monday to Friday in one room, a price per term (more for the
 * 90-minute class, less for the "Desde cero" course), its own colour for
 * each style and 50 students. Shows a school that charges by term.
 */
class BosqueSwing extends DemoSchoolProfile
{
    private const ROOM = 'Sala principal';

    public function key(): string
    {
        return 'bosque';
    }

    public function name(): string
    {
        return 'Bosque Swing';
    }

    public function skin(): string
    {
        return 'bosque';
    }

    public function rooms(): array
    {
        return [self::ROOM => 30];
    }

    public function disciplines(): array
    {
        return [
            'Lindy Hop' => [true, ['Desde cero', 'Iniciación', 'Iniciación +', 'Intermedio', 'Intermedio +', 'Avanzado', 'Avanzado +']],
            'Solo Jazz' => [false, ['Iniciación', 'Iniciación +', 'Intermedio', 'Intermedio +', 'Avanzado']],
            'Balboa' => [true, ['Multinivel']],
        ];
    }

    /** The school chose a colour for each style. */
    public function disciplineColours(): array
    {
        return ['Lindy Hop' => '#5b8def', 'Solo Jazz' => '#3fae7a', 'Balboa' => '#c98bdb'];
    }

    public function teachers(): array
    {
        return ['Carla', 'Bruno', 'Víctor', 'Nuria', 'Elisa', 'Óscar', 'Mateo', 'Silvia'];
    }

    public function loginTeacher(): string
    {
        return 'Víctor';
    }

    public function managerName(): string
    {
        return 'Elisa';
    }

    public function timetable(): array
    {
        $r = self::ROOM;

        return [
            ['Balboa', 'Multinivel', $r, 1, '17:30', 60, ['Nuria', 'Óscar']],
            ['Lindy Hop', 'Desde cero', $r, 1, '18:30', 60, ['Carla', 'Víctor']],
            ['Lindy Hop', 'Iniciación +', $r, 1, '19:30', 60, ['Carla', 'Víctor']],
            ['Solo Jazz', 'Avanzado', $r, 1, '20:30', 60, ['Silvia']],
            ['Solo Jazz', 'Iniciación', $r, 2, '18:30', 60, ['Silvia']],
            ['Lindy Hop', 'Iniciación', $r, 2, '19:30', 60, ['Elisa', 'Mateo']],
            ['Lindy Hop', 'Avanzado', $r, 2, '20:30', 60, ['Elisa', 'Víctor']],
            ['Solo Jazz', 'Iniciación +', $r, 3, '17:30', 60, ['Bruno']],
            ['Lindy Hop', 'Intermedio +', $r, 3, '18:30', 60, ['Nuria', 'Óscar']],
            ['Lindy Hop', 'Avanzado +', $r, 3, '19:30', 90, ['Nuria', 'Víctor']],
            ['Solo Jazz', 'Intermedio +', $r, 3, '21:00', 60, ['Bruno']],
            ['Lindy Hop', 'Iniciación', $r, 4, '18:30', 60, ['Carla', 'Mateo']],
            ['Solo Jazz', 'Iniciación +', $r, 4, '19:30', 60, ['Elisa']],
            ['Lindy Hop', 'Intermedio +', $r, 4, '20:30', 60, ['Elisa', 'Óscar']],
            ['Solo Jazz', 'Iniciación', $r, 5, '17:30', 60, ['Carla']],
            ['Lindy Hop', 'Iniciación +', $r, 5, '18:30', 60, ['Silvia', 'Bruno']],
            ['Lindy Hop', 'Avanzado', $r, 5, '19:30', 60, ['Silvia', 'Bruno']],
        ];
    }

    public function studentNames(): array
    {
        return $this->madeUpNames(50, 3);
    }

    /** 150 a term, 270 for a couple; the 90-minute class 220 and the "Desde cero" course 120. */
    public function priceTerm(Term $term, array $classes): void
    {
        $term->update(['price_unit' => PriceUnit::Term, 'period' => TermPeriod::Quarterly]);
        $term->prices()->create(['price_unit' => PriceUnit::Term, 'price' => 150, 'couple_price' => 270]);
        $term->visitPrices()->create(['price' => 14]);
        foreach ($classes as $class) {
            $own = $class->duration_minutes === 90 ? 220 : ($class->level->name === 'Desde cero' ? 120 : null);
            if ($own !== null) {
                $term->classPrices()->create(['dance_class_id' => $class->id, 'price_unit' => PriceUnit::Term, 'price' => $own]);
            }
        }
    }

    /** Four seasons, each starting on a Monday. */
    protected function termStarts(): array
    {
        return [[9, 14, 'Otoño {course}'], [12, 14, 'Invierno {course}'], [3, 15, 'Primavera {course}'], [6, 21, 'Verano {course}']];
    }

    protected function startsOnMonday(): bool
    {
        return true;
    }

    public function openSpotsClass(): array
    {
        return ['Lindy Hop', 'Intermedio', ['Elisa', 'Óscar']];
    }

    public function spareRoom(): string
    {
        return 'Sala 2';
    }

    /** A long weekend in December and the Christmas break. */
    public function holidays(CarbonImmutable $today): array
    {
        $year = $today->month >= 9 ? $today->year : $today->year - 1;
        $day = fn (int $y, int $m, int $d) => CarbonImmutable::create($y, $m, $d, 0, 0, 0, $today->timezone);

        return [
            ['Puente de diciembre', $day($year, 12, 7), $day($year, 12, 8)],
            ['Navidad', $day($year, 12, 23), $day($year + 1, 1, 7)],
        ];
    }

    /**
     * Events of every sort: a party at an outside venue, a monthly night at
     * a theatre, a morning social, and two whose dates are not set yet.
     */
    public function events(CarbonImmutable $today): array
    {
        $day = $today->startOfDay();
        $form = fn (string $name) => ['https://forms.example/bosque-'.$name, 'sign_up'];
        $theatre = DemoSchoolEvents::monthly($day, CarbonImmutable::WEDNESDAY, 1);

        return [
            [
                'name' => 'Noche de farolillos', 'kind' => 'party', 'tagline' => 'Fiesta con concurso de solo jazz',
                'venue' => 'Salón Las Acacias', 'address' => 'Calle de ejemplo 12',
                'price' => '12 €, con clase antes de la fiesta', 'link' => $form('farolillos'),
                'dates' => [DemoSchoolEvents::on($day->addWeeks(2)->next(CarbonImmutable::SATURDAY), '20:00', '02:00')],
            ],
            [
                'name' => 'Swing en el teatro', 'kind' => 'open_class', 'tagline' => 'Clase abierta y baile con DJ',
                'venue' => 'Teatro de ejemplo', 'address' => 'Plaza de ejemplo 3', 'hosts' => 'DJ invitado',
                'price' => '5 € anticipada', 'link' => ['https://tickets.example/swing-teatro', 'tickets'],
                'dates' => array_map(fn ($d) => DemoSchoolEvents::on($d, '22:00', '00:00'), $theatre),
            ],
            [
                'name' => 'El Claro', 'kind' => 'practice', 'room' => self::ROOM,
                'tagline' => 'Práctica en grupo con un profe a mano', 'price' => '4 € (donativo sugerido)',
                'link' => $form('claro'), 'dates' => [],
            ],
            [
                'name' => 'Swing con café', 'kind' => 'social', 'tagline' => 'Baile social matinal',
                'venue' => 'Café de ejemplo', 'address' => 'Avenida de ejemplo 8', 'price' => '5 € anticipada, 8 € en puerta',
                'link' => $form('cafe'),
                'dates' => [DemoSchoolEvents::on($day->addWeeks(3)->next(CarbonImmutable::SUNDAY), '11:30', '14:00')],
            ],
            [
                'name' => 'Swing en el parque', 'kind' => 'open_class', 'tagline' => 'Clase abierta y baile al aire libre',
                'venue' => 'Parque de ejemplo', 'price' => 'Gratis', 'dates' => [],
            ],
        ];
    }

    public function openLevels(): array
    {
        return ['Multinivel'];
    }
}
