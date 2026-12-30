<?php

namespace Tests\Feature;

use App\Models\ClassCouple;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Support\Attendance\OpenSpots;
use App\Support\Demo\DemoSchool;
use App\Support\Demo\Schools\DemoSchools;
use App\Support\Partners\Couples;
use App\Support\Partners\PartnerRequests;
use App\Support\Stats\Income;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use InvalidArgumentException;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** The three example schools: Swingeando (the default), Bosque Swing and Cabaret Swing. */
class DemoSchoolsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-11-18 10:00:00');
        $this->makeSchool(['school_name' => 'Mine', 'locale' => 'es']);
    }

    public function test_bosque_has_its_timetable_term_prices_and_fifty_students(): void
    {
        $student = User::factory()->create();
        app(DemoSchool::class)->build($student, null, DemoSchools::get('bosque'));

        // The timetable, plus a class starting in a few hours with open spots.
        $this->assertSame(17 + 1, DanceClass::query()->count());
        $this->assertSame(50, User::query()->where('role', 'student')->where('email', 'like', '%@'.DemoSchool::EMAIL_DOMAIN)->count());
        $current = Term::query()->where('starts_on', '<=', '2026-11-18')->orderByDesc('starts_on')->firstOrFail();
        $this->assertSame('Otoño 2026/27', $current->name);
        $this->assertSame([['term', 150.0]], $current->prices->map(fn ($p) => [$p->price_unit->value, (float) $p->price])->all());
        $this->assertSame(0, $current->bundles()->count());
        // The 90-minute classes and the beginners' class cost something else.
        $this->assertSame([120.0, 220.0], $current->classPrices()->orderBy('price')->pluck('price')->map(fn ($p) => (float) $p)->unique()->values()->all());
        $this->assertTrue(Enrolment::query()->where('user_id', $student->id)->exists());
        $this->assertSame('bosque', Setting::current()->demo_data['school']);
        // Some came with a partner, the student who can log in too, in roles that go together.
        $couples = ClassCouple::query()->where('term_id', $current->id)->get();
        $this->assertGreaterThan(5, $couples->count());
        $this->assertSame(1, $couples->filter(fn (ClassCouple $c) => $c->has($student->id))->count());
        foreach ($couples as $c) {
            [$one, $other] = app(Couples::class)->enrolmentsOf($c);
            $this->assertTrue($one->role->fits($other->role));
        }
        $this->assertSame(1, app(PartnerRequests::class)->toApprove());
        // The bulletin board has posts of both kinds, someone to answer and someone who said yes.
        $board = $this->actingAs($student)->getJson('/api/student/board')->assertOk()->json();
        $this->assertSame(['class', 'practice'], collect($board['posts'])->pluck('kind')->unique()->sort()->values()->all());
        $this->assertSame(['couples', 'group', 'person'], collect($board['posts'])->pluck('company')->filter()->unique()->sort()->values()->all());
        $this->assertSame(['pending'], array_column($board['mine'][0]['interested'], 'status'));
        $this->assertCount(1, $board['contacts']);
        // Its styles have the colours the school chose.
        $this->assertSame(
            ['Balboa' => '#c98bdb', 'Lindy Hop' => '#5b8def', 'Solo Jazz' => '#3fae7a'],
            Discipline::query()->orderBy('name')->pluck('colour', 'name')->all(),
        );
        // Its events: a party outside the school, a monthly night at the theatre, dates still to be announced.
        $events = collect($this->actingAs($student)->getJson('/api/events')->assertOk()->json('data'))->keyBy('name');
        $this->assertSame(['Noche de farolillos', 'Swing en el teatro', 'El Claro', 'Swing con café', 'Swing en el parque'], $events->keys()->all());
        $this->assertSame('Salón Las Acacias', $events['Noche de farolillos']['venue']);
        // The first Wednesday of each month: one two weeks ago, then the next three.
        $this->assertSame(['2026-11-04', '2026-12-02', '2027-01-06', '2027-02-03'], array_column($events['Swing en el teatro']['dates'], 'starts_on'));
        $this->assertSame([], $events['El Claro']['dates']);
    }

    /** On a Thursday, when most students have a class, and on a Wednesday whose evening the student has one. */
    #[TestWith(['2026-12-24 10:50:00'])]
    #[TestWith(['2026-12-23 15:20:00'])]
    public function test_the_student_who_logs_in_can_always_take_an_open_spot(string $now): void
    {
        CarbonImmutable::setTestNow($now);
        $student = User::factory()->create();
        app(DemoSchool::class)->build($student);

        $this->assertNotEmpty(app(OpenSpots::class)->availableFor($student));
    }

    public function test_swingeando_has_a_full_class_that_three_wait_for_and_the_student_can_join(): void
    {
        $student = User::factory()->create();
        app(DemoSchool::class)->build($student);

        $waiting = WaitlistEntry::query()->get();
        $this->assertCount(3, $waiting);
        $this->assertCount(1, $waiting->pluck('dance_class_id')->unique());
        $full = $this->actingAs($student)->getJson('/api/student/waitlist')->assertOk()->json('full');
        $this->assertSame([$waiting[0]->dance_class_id], array_column(array_column($full, 'class'), 'id'));
    }

    public function test_cabaret_prices_by_classes_a_week_with_a_hundred_students(): void
    {
        $student = User::factory()->create();
        app(DemoSchool::class)->build($student, null, DemoSchools::get('cabaret'));

        $this->assertSame(35 + 1, DanceClass::query()->count());
        $this->assertSame(100, User::query()->where('role', 'student')->where('email', 'like', '%@'.DemoSchool::EMAIL_DOMAIN)->count());
        $current = Term::query()->where('starts_on', '<=', '2026-11-18')->orderByDesc('starts_on')->firstOrFail();
        $this->assertSame('1er trimestre 2026/27', $current->name);
        $this->assertSame([
            ['name' => 'Una clase', 'classes' => 1, 'prices' => [['price_unit' => 'month', 'price' => 48], ['price_unit' => 'term', 'price' => 130]]],
            ['name' => 'Dos clases', 'classes' => 2, 'prices' => [['price_unit' => 'month', 'price' => 85], ['price_unit' => 'term', 'price' => 230]]],
            ['name' => 'Pase Total', 'classes' => 3, 'prices' => [['price_unit' => 'month', 'price' => 115], ['price_unit' => 'term', 'price' => 310]]],
        ], json_decode(json_encode($current->bundleOffers()), true));
        // Some students take two or three classes a week: the bundles apply.
        $classesPerStudent = Enrolment::query()->where('term_id', $current->id)->get()->countBy('user_id');
        $this->assertGreaterThan(10, $classesPerStudent->filter(fn ($n) => $n >= 2)->count());

        $year = app(Income::class)->forYear(2026);
        $row = collect($year['terms'])->firstWhere('term.name', '1er trimestre 2026/27');
        $this->assertNotEmpty($row['bundles']);

        // The season's party just happened, the festival is about four months away.
        $events = collect($this->actingAs($student)->getJson('/api/events')->json('data'))->keyBy('kind');
        $this->assertTrue($events['party']['past']);
        $this->assertSame(['2027-03-19', '2027-03-21'], [$events['festival']['dates'][0]['starts_on'], $events['festival']['dates'][0]['ends_on']]);
        $this->assertSame('Incluida en tu tarifa', $events['practice']['price']);
    }

    public function test_an_unknown_school_is_refused(): void
    {
        $this->expectException(InvalidArgumentException::class);
        DemoSchools::get('nope');
    }
}
