<?php

namespace App\Support\Demo\Schools;

use App\Enums\PriceUnit;
use App\Models\Term;
use App\Support\Demo\DemoSchoolEvents;
use App\Support\Skins\SkinManifest;
use Carbon\CarbonImmutable;

/**
 * The app's own example school: four styles, three rooms, eight weekly
 * classes, calendar quarters at 40 a month or 110 a quarter (the 90-minute
 * class costs more), 24 students, the default skin.
 */
class Swingeando extends DemoSchoolProfile
{
    public function key(): string
    {
        return 'swingeando';
    }

    public function name(): string
    {
        return 'Swingeando';
    }

    public function skin(): string
    {
        return SkinManifest::DEFAULT;
    }

    public function rooms(): array
    {
        return ['Sala grande' => 40, 'Sala pequeña' => 20, 'Altillo' => 9];
    }

    public function disciplines(): array
    {
        return [
            'Lindy hop' => [true, ['Beginners', 'Intermediate', 'Advanced', 'Advanced+']],
            'Balboa' => [true, ['Beginners', 'Intermediate']],
            'Shag' => [true, ['Beginners']],
            'Solo jazz' => [false, ['Open level']],
        ];
    }

    public function teachers(): array
    {
        return ['Marta', 'Pablo', 'Lucía', 'Ana', 'Jorge'];
    }

    public function loginTeacher(): string
    {
        return 'Lucía';
    }

    public function managerName(): string
    {
        return 'Marta';
    }

    public function timetable(): array
    {
        return [
            ['Lindy hop', 'Beginners', 'Sala grande', 1, '19:00', 75, ['Marta', 'Pablo']],
            ['Lindy hop', 'Intermediate', 'Sala grande', 1, '20:15', 75, ['Marta', 'Pablo']],
            ['Balboa', 'Beginners', 'Sala pequeña', 1, '19:00', 60, ['Lucía']],
            ['Lindy hop', 'Advanced', 'Sala grande', 3, '20:00', 75, ['Ana', 'Jorge']],
            ['Shag', 'Beginners', 'Altillo', 3, '20:00', 60, ['Jorge']],
            ['Lindy hop', 'Advanced+', 'Sala grande', 4, '20:00', 90, ['Ana', 'Jorge']],
            ['Solo jazz', 'Open level', 'Sala pequeña', 4, '19:00', 60, ['Lucía']],
            ['Balboa', 'Intermediate', 'Sala pequeña', 6, '12:00', 75, ['Lucía']],
        ];
    }

    public function studentNames(): array
    {
        return [
            'Lucía Martín', 'Hugo García', 'Martina López', 'Pablo Sánchez', 'Sofía Romero', 'Daniel Torres',
            'Julia Navarro', 'Álvaro Ruiz', 'Paula Díaz', 'Mario Moreno', 'Carmen Gil', 'Javier Ortega',
            'Elena Castro', 'Diego Ramos', 'Irene Vega', 'Sergio Molina', 'Laura Herrera', 'Adrián Blanco',
            'Nerea Iglesias', 'Raúl Medina', 'Claudia Rubio', 'Marcos Prieto', 'Alba Serrano', 'Iván Cano',
        ];
    }

    public function priceTerm(Term $term, array $classes): void
    {
        $term->update(['price_unit' => PriceUnit::Month]);
        $term->prices()->createMany([['price_unit' => PriceUnit::Month, 'price' => 40, 'couple_price' => 72], ['price_unit' => PriceUnit::Quarter, 'price' => 110, 'couple_price' => 200]]);
        $term->visitPrices()->create(['price' => 12]);
        foreach ($classes as $class) {
            if ($class->duration_minutes === 90) {
                $term->classPrices()->createMany([
                    ['dance_class_id' => $class->id, 'price_unit' => PriceUnit::Month, 'price' => 50, 'couple_price' => 90],
                    ['dance_class_id' => $class->id, 'price_unit' => PriceUnit::Quarter, 'price' => 140, 'couple_price' => 255],
                ]);
                $term->visitPrices()->create(['dance_class_id' => $class->id, 'price' => 15]);
            }
        }
    }

    protected function termStarts(): array
    {
        return [[1, 1, 'ene – mar {year}'], [4, 1, 'abr – jun {year}'], [7, 1, 'jul – sep {year}'], [10, 1, 'oct – dic {year}']];
    }

    public function openSpotsClass(): array
    {
        return ['Lindy hop', 'Intermediate', ['Marta', 'Pablo']];
    }

    public function payAtOnce(): ?PriceUnit
    {
        return PriceUnit::Quarter;
    }

    public function spareRoom(): string
    {
        return 'Sala 3';
    }

    /** One example holiday, next Monday. */
    public function holidays(CarbonImmutable $today): array
    {
        $monday = $today->next(CarbonImmutable::MONDAY);

        return [['Festivo de ejemplo', $monday, $monday]];
    }

    /** A monthly social, a Saturday workshop with a guest teacher and the end-of-term party. */
    public function events(CarbonImmutable $today): array
    {
        $day = $today->startOfDay();
        $term = collect($this->terms($today))->first(fn ($t) => $t['starts_on'] <= $today && $today <= $t['ends_on']->endOfDay());
        $party = $term['ends_on']->previous(CarbonImmutable::FRIDAY);

        return [
            [
                'name' => 'Social del mes', 'kind' => 'social', 'room' => 'Sala grande', 'tagline' => 'Baile social con DJ',
                'price' => '4 € alumnos, 6 € el resto',
                'dates' => array_map(fn ($d) => DemoSchoolEvents::on($d, '21:30', '01:00'), DemoSchoolEvents::monthly($day, CarbonImmutable::SATURDAY, -1)),
            ],
            [
                'name' => 'Taller de Balboa', 'kind' => 'workshop', 'room' => 'Sala pequeña', 'tagline' => 'Tres horas de Balboa con un profe invitado',
                'audience' => 'Nivel intermedio o más', 'hosts' => 'Profe invitado', 'price' => '35 €',
                'link' => ['https://forms.example/swingeando-taller', 'sign_up'],
                'dates' => [DemoSchoolEvents::on($day->addWeeks(2)->next(CarbonImmutable::SATURDAY), '11:00', '14:00')],
            ],
            [
                'name' => 'Fiesta de fin de trimestre', 'kind' => 'party', 'room' => 'Sala grande',
                'tagline' => 'Para celebrar el trimestre bailando', 'price' => 'Gratis para alumnos',
                'dates' => [DemoSchoolEvents::on($party->toDateString() > $day->toDateString() ? $party : $day->addWeeks(4)->next(CarbonImmutable::FRIDAY), '21:00', '01:00')],
            ],
        ];
    }

    public function enrolsByLevel(): bool
    {
        return false;
    }
}
