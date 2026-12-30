<?php

namespace App\Support\Demo\Schools;

use App\Enums\PriceUnit;
use App\Enums\TermPeriod;
use App\Models\Term;
use App\Support\Demo\DemoSchoolEvents;
use Carbon\CarbonImmutable;

/**
 * Cabaret Swing, a made-up school: a big one with 35 classes of Lindy Hop,
 * Solo Jazz, Shag and Claqué from Monday to Friday, up to
 * three at once in three rooms, many levels, bundles by classes a week
 * (Una clase, Dos clases, Pase Total), a cheaper Iniciación and 100 students. Shows
 * a school that charges by bundles.
 */
class CabaretSwing extends DemoSchoolProfile
{
    public function key(): string
    {
        return 'cabaret';
    }

    public function name(): string
    {
        return 'Cabaret Swing';
    }

    public function skin(): string
    {
        return 'cabaret';
    }

    public function rooms(): array
    {
        return ['Sala 1' => 24, 'Sala 2' => 20, 'Sala 3' => 16];
    }

    public function disciplines(): array
    {
        return [
            'Lindy Hop' => [true, [
                'Iniciación', 'Básico 1', 'Básico 2', 'Básico 3', 'Intermedio 1', 'Intermedio 2', 'Avanzado 1', 'Avanzado 2', 'Coreografía',
            ]],
            'Solo Jazz' => [false, ['Iniciación', 'Básico 1', 'Básico 2', 'Intermedio', 'Avanzado', 'Coreografía']],
            'Shag' => [true, ['Iniciación', 'Intermedio']],
            'Claqué' => [false, ['Iniciación', 'Intermedio']],
        ];
    }

    public function teachers(): array
    {
        return ['Berta', 'Gael', 'Clara', 'Simón', 'Nico', 'Rita', 'Olga', 'Eva', 'Noelia', 'Dani', 'Quique'];
    }

    public function loginTeacher(): string
    {
        return 'Clara';
    }

    public function managerName(): string
    {
        return 'Berta';
    }

    /** Sala 1 has a class at every hour; the others fill the busiest ones. */
    public function timetable(): array
    {
        $l = 'Lindy Hop';
        $s = 'Solo Jazz';

        return [
            // Monday
            [$l, 'Iniciación', 'Sala 1', 1, '18:00', 60, ['Berta', 'Gael']],
            [$s, 'Básico 1', 'Sala 2', 1, '18:00', 60, ['Clara']],
            [$l, 'Básico 2', 'Sala 1', 1, '19:00', 60, ['Berta', 'Dani']],
            ['Claqué', 'Iniciación', 'Sala 2', 1, '19:00', 60, ['Olga']],
            [$l, 'Intermedio 1', 'Sala 1', 1, '20:00', 60, ['Clara', 'Simón']],
            [$s, 'Intermedio', 'Sala 2', 1, '20:00', 60, ['Rita']],
            [$l, 'Avanzado 1', 'Sala 1', 1, '21:00', 60, ['Rita', 'Gael']],
            // Tuesday
            [$s, 'Iniciación', 'Sala 1', 2, '18:00', 60, ['Nico']],
            [$l, 'Básico 1', 'Sala 1', 2, '19:00', 60, ['Clara', 'Quique']],
            [$s, 'Básico 2', 'Sala 2', 2, '19:00', 60, ['Eva']],
            ['Shag', 'Iniciación', 'Sala 3', 2, '19:00', 60, ['Olga', 'Simón']],
            [$l, 'Básico 3', 'Sala 1', 2, '20:00', 60, ['Eva', 'Nico']],
            [$l, 'Iniciación', 'Sala 2', 2, '20:00', 60, ['Clara', 'Quique']],
            [$l, 'Intermedio 2', 'Sala 1', 2, '21:00', 60, ['Eva', 'Simón']],
            // Wednesday
            [$l, 'Básico 1', 'Sala 1', 3, '18:00', 60, ['Noelia', 'Gael']],
            [$l, 'Básico 3', 'Sala 1', 3, '19:00', 60, ['Noelia', 'Gael']],
            [$s, 'Básico 1', 'Sala 2', 3, '19:00', 60, ['Berta']],
            [$l, 'Avanzado 2', 'Sala 1', 3, '20:00', 60, ['Berta', 'Simón']],
            [$s, 'Avanzado', 'Sala 2', 3, '20:00', 60, ['Nico']],
            ['Claqué', 'Intermedio', 'Sala 3', 3, '20:00', 60, ['Olga']],
            [$l, 'Coreografía', 'Sala 1', 3, '21:00', 60, ['Berta', 'Simón']],
            // Thursday
            [$l, 'Iniciación', 'Sala 1', 4, '18:00', 60, ['Eva', 'Dani']],
            [$s, 'Intermedio', 'Sala 2', 4, '18:00', 60, ['Rita']],
            [$l, 'Básico 2', 'Sala 1', 4, '19:00', 60, ['Clara', 'Dani']],
            [$l, 'Intermedio 1', 'Sala 2', 4, '19:00', 60, ['Rita', 'Quique']],
            [$l, 'Intermedio 2', 'Sala 1', 4, '20:00', 60, ['Clara', 'Gael']],
            ['Shag', 'Intermedio', 'Sala 3', 4, '20:00', 60, ['Olga', 'Dani']],
            [$s, 'Coreografía', 'Sala 1', 4, '21:00', 60, ['Rita']],
            // Friday
            [$s, 'Básico 2', 'Sala 1', 5, '18:00', 60, ['Noelia']],
            [$l, 'Básico 1', 'Sala 2', 5, '18:00', 60, ['Eva', 'Nico']],
            [$l, 'Básico 2', 'Sala 1', 5, '19:00', 60, ['Noelia', 'Quique']],
            [$s, 'Iniciación', 'Sala 2', 5, '19:00', 60, ['Eva']],
            [$l, 'Básico 3', 'Sala 1', 5, '20:00', 60, ['Berta', 'Nico']],
            [$l, 'Iniciación', 'Sala 2', 5, '20:00', 60, ['Noelia', 'Quique']],
            [$l, 'Avanzado 1', 'Sala 1', 5, '21:00', 60, ['Berta', 'Simón']],
        ];
    }

    public function studentNames(): array
    {
        return $this->madeUpNames(100, 11);
    }

    /**
     * 48 a month or 130 a term for one class, with bundles for 2 and 3
     * classes a week; Iniciación classes cost 40 or 110 on their own.
     */
    public function priceTerm(Term $term, array $classes): void
    {
        $term->update(['price_unit' => PriceUnit::Month, 'period' => TermPeriod::Quarterly]);
        $term->prices()->createMany([['price_unit' => PriceUnit::Month, 'price' => 48], ['price_unit' => PriceUnit::Term, 'price' => 130]]);
        $term->visitPrices()->create(['price' => 15]);
        foreach ([['Una clase', 1, 48, 130], ['Dos clases', 2, 85, 230], ['Pase Total', 3, 115, 310]] as [$name, $n, $month, $whole]) {
            $term->bundles()->createMany([
                ['name' => $name, 'classes' => $n, 'price_unit' => PriceUnit::Month, 'price' => $month],
                ['name' => $name, 'classes' => $n, 'price_unit' => PriceUnit::Term, 'price' => $whole],
            ]);
        }
        foreach ($classes as $class) {
            if ($class->level->name === 'Iniciación') {
                $term->classPrices()->createMany([
                    ['dance_class_id' => $class->id, 'price_unit' => PriceUnit::Month, 'price' => 40],
                    ['dance_class_id' => $class->id, 'price_unit' => PriceUnit::Term, 'price' => 110],
                ]);
            }
        }
    }

    protected function termStarts(): array
    {
        return [[10, 1, '1er trimestre {course}'], [1, 1, '2º trimestre {course}'], [4, 1, '3er trimestre {course}'], [7, 1, 'Verano {course}']];
    }

    public function openSpotsClass(): array
    {
        return ['Lindy Hop', 'Básico 2', ['Simón', 'Rita']];
    }

    public function payAtOnce(): ?PriceUnit
    {
        return PriceUnit::Term;
    }

    public function spareRoom(): string
    {
        return 'Sala 4';
    }

    public function holidays(CarbonImmutable $today): array
    {
        $year = $today->month >= 9 ? $today->year : $today->year - 1;

        return [['Navidad', CarbonImmutable::create($year, 12, 23, 0, 0, 0, $today->timezone), CarbonImmutable::create($year + 1, 1, 6, 0, 0, 0, $today->timezone)]];
    }

    /**
     * A talk with a practice, the season's party (just held), a three-day
     * festival in about four months, and the monthly practice and Sunday
     * morning social its prices include.
     */
    public function events(CarbonImmutable $today): array
    {
        $day = $today->startOfDay();
        $festival = $day->addMonths(4)->next(CarbonImmutable::FRIDAY);
        $party = $day->subDays(9)->previous(CarbonImmutable::SATURDAY);
        $form = fn (string $name) => ['https://forms.example/cabaret-'.$name, 'sign_up'];

        return [
            [
                'name' => 'Charla y práctica', 'kind' => 'talk', 'room' => 'Sala 1',
                'tagline' => 'Una charla sobre la historia del swing y práctica después',
                'description' => "Empezamos con una charla corta y seguimos bailando.\nTrae tus preguntas.",
                'price' => 'Gratis para alumnos', 'link' => $form('charla'),
                'dates' => [DemoSchoolEvents::on($day->next(CarbonImmutable::FRIDAY)->addWeek(), '20:00', '22:30')],
            ],
            [
                'name' => in_array($party->month, [11, 12, 1], true) ? 'Fiesta de Navidad '.$party->year : 'Fiesta de fin de trimestre',
                'kind' => 'party', 'room' => 'Sala 1', 'tagline' => 'La fiesta de la escuela',
                'link' => $form('fiesta'), 'dates' => [DemoSchoolEvents::on($party)],
            ],
            [
                'name' => 'Festival de aniversario '.$festival->year, 'kind' => 'festival',
                'tagline' => 'Tres días de clases, bailes y conciertos',
                'description' => 'Celebramos diez años de escuela con profes invitados, bailes cada noche y música en directo.',
                'venue' => 'Varias salas de la ciudad', 'price' => 'Pases en el formulario', 'hosts' => 'Profes invitados y banda en directo',
                'link' => $form('festival'), 'extra' => ['https://cabaret.example/festival-horario.pdf', 'Horario (PDF)'],
                'dates' => [DemoSchoolEvents::on($festival, last: $festival->addDays(2))],
            ],
            [
                'name' => 'Práctica mensual', 'kind' => 'practice', 'room' => 'Sala 1',
                'tagline' => 'Para practicar lo aprendido', 'price' => 'Incluida en tu tarifa',
                'dates' => array_map(fn ($d) => DemoSchoolEvents::on($d, '20:30', '23:00'), DemoSchoolEvents::monthly($day, CarbonImmutable::FRIDAY, 1)),
            ],
            [
                'name' => 'Baile de domingo', 'kind' => 'social', 'room' => 'Sala 1', 'tagline' => 'Baile social de domingo por la mañana',
                'price' => 'Incluido en el Pase Total · 7 € para el resto',
                'dates' => array_map(fn ($d) => DemoSchoolEvents::on($d, '12:00', '14:30'), DemoSchoolEvents::monthly($day, CarbonImmutable::SUNDAY, -1)),
            ],
        ];
    }
}
