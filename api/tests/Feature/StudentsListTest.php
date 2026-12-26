<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** The managers' students list for a term: classes and disciplines. Today is Monday 2027-01-04. */
class StudentsListTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private Term $autumn;

    private Term $winter;

    private Term $spring;

    private DanceClass $lindy;

    private DanceClass $solo;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->actingAs(User::factory()->manager()->create());

        $this->autumn = $this->makeTerm('Autumn', '2026-10-01', '2026-12-31', 'quarterly');
        $this->winter = $this->makeTerm('Winter', '2027-01-01', '2027-03-31', 'quarterly');
        $this->spring = $this->makeTerm('Spring', '2027-04-01', '2027-06-30', 'quarterly');
        $this->lindy = $this->makeClass('Lindy hop', 'Open', 2);
        $this->solo = $this->makeClass('Solo jazz', 'Open', 3);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    /** @param  array<string, mixed>  $extra */
    private function enrol(User $student, DanceClass $class, Term $term, array $extra = []): void
    {
        Enrolment::query()->create(['user_id' => $student->id, 'dance_class_id' => $class->id, 'term_id' => $term->id] + $extra);
    }

    /** @return array<string, array<string, mixed>> The students in the answer, by name. */
    private function list(string $query = ''): array
    {
        return collect($this->getJson("/api/manager/students{$query}")->assertOk()->json('data'))->keyBy('name')->all();
    }

    public function test_each_student_has_the_disciplines_of_their_classes_this_term(): void
    {
        $lola = User::factory()->create(['name' => 'Lola']);
        $this->enrol($lola, $this->lindy, $this->winter, ['role' => 'follower']);
        $this->enrol($lola, $this->solo, $this->winter);
        $this->enrol(User::factory()->create(['name' => 'Pepe']), $this->lindy, $this->spring, ['role' => 'leader']);

        $this->getJson('/api/manager/students')
            ->assertJsonPath('current_term.name', 'Winter')
            ->assertJsonPath('term.name', 'Winter');
        $students = $this->list();
        $this->assertSame(2, $students['Lola']['enrolments_count']);
        $this->assertEqualsCanonicalizing([$this->lindy->discipline_id, $this->solo->discipline_id], $students['Lola']['discipline_ids']);
        $this->assertSame(0, $students['Pepe']['enrolments_count']);
        $this->assertSame([], $students['Pepe']['discipline_ids']);
    }

    public function test_another_term_shows_who_is_enrolled_in_it(): void
    {
        $this->enrol(User::factory()->create(['name' => 'Lola']), $this->lindy, $this->winter, ['role' => 'follower']);
        $this->enrol(User::factory()->create(['name' => 'Pepe']), $this->solo, $this->spring);

        $this->getJson("/api/manager/students?term_id={$this->spring->id}")
            ->assertJsonPath('current_term.name', 'Winter')
            ->assertJsonPath('term.name', 'Spring');
        $students = $this->list("?term_id={$this->spring->id}");
        $this->assertSame(0, $students['Lola']['enrolments_count']);
        $this->assertSame([], $students['Lola']['discipline_ids']);
        $this->assertSame(1, $students['Pepe']['enrolments_count']);
        $this->assertSame([$this->solo->discipline_id], $students['Pepe']['discipline_ids']);
    }

    public function test_a_past_term_counts_every_enrolment_it_had_and_the_current_one_only_those_still_running(): void
    {
        $lola = User::factory()->create(['name' => 'Lola']);
        $this->enrol($lola, $this->lindy, $this->autumn, ['role' => 'follower', 'ends_on' => '2026-11-15']);
        $this->enrol($lola, $this->solo, $this->winter, ['ends_on' => '2027-01-02']);

        $autumn = $this->list("?term_id={$this->autumn->id}");
        $this->assertSame(1, $autumn['Lola']['enrolments_count']);
        $this->assertSame([$this->lindy->discipline_id], $autumn['Lola']['discipline_ids']);

        $winter = $this->list();
        $this->assertSame(0, $winter['Lola']['enrolments_count']);
        $this->assertSame([], $winter['Lola']['discipline_ids']);
    }

    public function test_each_student_has_the_level_of_each_class(): void
    {
        $lola = User::factory()->create(['name' => 'Lola']);
        $advanced = $this->makeClass(level: 'Advanced', weekday: 4, at: '20:00', position: 3);
        $this->enrol($lola, $advanced, $this->winter, ['role' => 'follower']);
        $this->enrol($lola, $this->lindy, $this->winter, ['role' => 'follower']);
        $this->enrol($lola, $this->solo, $this->winter);

        $this->assertSame([
            ['discipline_id' => $this->lindy->discipline_id, 'name' => 'Open'],
            ['discipline_id' => $this->lindy->discipline_id, 'name' => 'Advanced'],
            ['discipline_id' => $this->solo->discipline_id, 'name' => 'Open'],
        ], $this->list()['Lola']['class_levels']);
    }

    public function test_each_student_has_the_disciplines_they_took_until_the_end_of_the_term_before(): void
    {
        $lola = User::factory()->create(['name' => 'Lola']);
        $this->enrol($lola, $this->lindy, $this->autumn, ['role' => 'follower']);
        $this->enrol($lola, $this->solo, $this->autumn, ['ends_on' => '2026-11-15']);
        User::factory()->create(['name' => 'Pepe']);

        $this->getJson('/api/manager/students')->assertJsonPath('previous_term.name', 'Autumn');
        $students = $this->list();
        $this->assertSame([$this->lindy->discipline_id], $students['Lola']['previous_discipline_ids']);
        $this->assertSame([], $students['Pepe']['previous_discipline_ids']);

        $this->getJson("/api/manager/students?term_id={$this->autumn->id}")->assertJsonPath('previous_term', null);
        $this->assertArrayNotHasKey('previous_discipline_ids', $this->list("?term_id={$this->autumn->id}")['Lola']);
    }

    public function test_an_unknown_term_is_refused(): void
    {
        $this->getJson('/api/manager/students?term_id=999999')->assertStatus(422)->assertJsonValidationErrors('term_id');
    }

    public function test_the_search_looks_for_the_signs_people_type(): void
    {
        foreach (['Ana Uno' => 'ana_uno@example.com', 'Ana Dos' => 'ana.dos@example.com', 'Bea ! 100%' => 'bea@example.com'] as $name => $email) {
            User::factory()->create(['name' => $name, 'email' => $email]);
        }
        $found = fn (string $q) => collect($this->getJson('/api/manager/students?search='.urlencode($q))->assertOk()->json('data'))->pluck('name')->all();
        $this->assertSame(['Ana Uno'], $found('ana_'));
        $this->assertSame(['Bea ! 100%'], $found('%'));
        $this->assertSame(['Bea ! 100%'], $found('! 1'));
        $this->assertSame(['Ana Dos', 'Ana Uno'], $found('ANA'));
        $this->assertSame([], $found('\\'));
    }
}
