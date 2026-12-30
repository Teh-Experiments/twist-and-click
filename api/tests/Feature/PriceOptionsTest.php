<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * A term offering several prices (40 a month or 110 a quarter, cheaper for
 * paying at once), with each enrolment paying the one it chose.
 */
class PriceOptionsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private DanceClass $lindy;

    private DanceClass $solo;

    private Term $q1;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->lindy = $this->makeClass(level: 'Open');
        $this->solo = $this->makeClass('Solo jazz', 'Open', 4, partnered: false);
        $this->q1 = $this->makeTerm('Q1', '2027-01-01', '2027-03-31', 'quarterly', ['price_unit' => 'month']);
        $this->q1->prices()->createMany([['price_unit' => 'month', 'price' => 40], ['price_unit' => 'quarter', 'price' => 110]]);
        // Lindy hop costs more, for either option.
        $this->q1->classPrices()->createMany([
            ['dance_class_id' => $this->lindy->id, 'price_unit' => 'month', 'price' => 50],
            ['dance_class_id' => $this->lindy->id, 'price_unit' => 'quarter', 'price' => 140],
        ]);
    }

    private function enrol(DanceClass $class, string $name, ?string $unit = null): Enrolment
    {
        return Enrolment::query()->create([
            'user_id' => User::factory()->create(['name' => $name])->id, 'dance_class_id' => $class->id, 'term_id' => $this->q1->id,
            'role' => $class->discipline->partnered ? 'leader' : null, 'price_unit' => $unit,
        ]);
    }

    public function test_a_refused_date_leaves_the_price_as_it_was(): void
    {
        $ana = $this->enrol($this->lindy, 'Ana', 'month');

        $this->actingAs($this->manager)->putJson("/api/manager/enrolments/{$ana->id}", ['price_unit' => 'quarter', 'starts_on' => '2028-01-01'])
            ->assertJsonValidationErrors('starts_on');
        $this->assertSame('month', $ana->refresh()->price_unit?->value);
    }

    public function test_an_enrolment_says_the_price_the_student_pays(): void
    {
        foreach (['quarter', null, 'week'] as $unit) {
            $this->enrol($this->lindy, 'Student '.($unit ?? 'z'), $unit);
        }
        $said = fn () => collect($this->actingAs($this->manager)
            ->getJson("/api/manager/classes/{$this->lindy->id}/enrolments?term_id={$this->q1->id}")->assertOk()->json('data'))
            ->pluck('price_unit', 'student.name')->all();

        // The default for whoever chose none, or one the term no longer offers.
        $this->assertSame(['Student quarter' => 'quarter', 'Student week' => 'month', 'Student z' => 'month'], $said());
        $this->q1->prices()->delete();
        $this->assertSame([null], array_values(array_unique($said())));
    }

    public function test_a_price_the_term_has_dropped_does_not_stop_a_change_of_class(): void
    {
        $ana = $this->enrol($this->lindy, 'Ana', 'quarter');
        $this->q1->classPrices()->delete();
        $this->q1->prices()->where('price_unit', 'quarter')->delete();

        $this->actingAs($this->manager)->postJson("/api/manager/enrolments/{$ana->id}/move", ['dance_class_id' => $this->solo->id])->assertSuccessful();
        // They pay the term's own price from now on.
        $this->assertNull(Enrolment::query()->where('dance_class_id', $this->solo->id)->sole()->price_unit);
    }

    /** @param  list<string>  $units */
    private function offer(array $units, string $default, bool $confirm = false): TestResponse
    {
        return $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->q1->id}/prices", [
            'options' => array_map(fn (string $u) => ['price_unit' => $u, 'price' => $u === 'month' ? 40 : 110], $units),
            'price_unit' => $units === [] ? null : $default, 'classes' => [], 'confirm' => $confirm,
        ]);
    }

    public function test_taking_away_a_price_asks_first_for_whoever_pays_it(): void
    {
        // Ana pays by the month as most do, Ben because he chose it, and in two classes; Eva by the quarter.
        $this->enrol($this->lindy, 'Ana');
        $ben = $this->enrol($this->lindy, 'Ben', 'month');
        $ben->replicate()->fill(['dance_class_id' => $this->solo->id, 'role' => null])->save();
        $this->enrol($this->lindy, 'Eva', 'quarter');

        $this->offer(['quarter'], 'quarter')->assertConflict()->assertJsonPath('confirm_required', true)->assertJsonPath('impact.students', 2)
            ->assertJsonPath('message', trans_choice('school.prices_moved', 2));
        $this->assertSame(2, $this->q1->prices()->count());
        $this->offer([], 'month')->assertConflict()->assertJsonPath('impact.students', 3)->assertJsonPath('message', trans_choice('school.prices_none_left', 3));

        $this->offer(['quarter'], 'quarter', confirm: true)->assertOk();
        // Nobody pays by the month any more: nothing to ask.
        $this->offer(['quarter', 'month'], 'quarter')->assertOk();
    }

    public function test_another_price_for_new_enrolments_leaves_the_others_paying_theirs(): void
    {
        $ana = $this->enrol($this->lindy, 'Ana');

        $this->offer(['month', 'quarter'], 'quarter')->assertOk()->assertJsonPath('term.price_unit', 'quarter');

        $this->assertSame('month', $ana->refresh()->price_unit?->value);
    }

    public function test_a_price_may_have_more_digits_than_euros_need(): void
    {
        // Guaraníes, pesos or dongs: a month can cost millions.
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->q1->id}/prices", [
            'price_unit' => 'month', 'options' => [['price_unit' => 'month', 'price' => 1500000]], 'classes' => [],
        ])->assertOk();
        $this->assertEquals(1500000, $this->q1->prices()->where('price_unit', 'month')->value('price'));
    }

    public function test_each_enrolment_pays_its_option_at_its_class_price(): void
    {
        // The default (a month): 50 in each month.
        $ana = $this->enrol($this->lindy, 'Ana');
        // The quarter at once: 110 and 140, spread over its 90 days.
        $this->enrol($this->solo, 'Ben', 'quarter');
        $this->enrol($this->lindy, 'Eva', 'quarter');

        $res = $this->actingAs($this->manager)->getJson('/api/manager/stats/income?year=2027')->assertOk()
            ->assertJsonPath('terms.0.term.price_unit', 'month')
            ->assertJsonPath('terms.0.term.prices.1', ['price_unit' => 'quarter', 'price' => 110, 'couple_price' => null])
            ->assertJsonPath('terms.0.plans', [['price_unit' => 'month', 'students' => 1], ['price_unit' => 'quarter', 'students' => 2]]);
        $this->assertEqualsWithDelta(50 + 250 * 31 / 90, $res->json('months.0.enrolled'), 0.01);
        $this->assertEqualsWithDelta(400, $res->json('totals.enrolled'), 0.001);

        // Ana changes to the quarter; a price the term does not offer is refused.
        $this->putJson("/api/manager/enrolments/{$ana->id}", ['price_unit' => 'week'])->assertJsonValidationErrors('price_unit');
        $this->putJson("/api/manager/enrolments/{$ana->id}", ['price_unit' => 'quarter'])->assertOk()->assertJsonPath('data.price_unit', 'quarter');
        $this->assertEqualsWithDelta(390, $this->getJson('/api/manager/stats/income?year=2027')->json('totals.enrolled'), 0.001);

        // An option the term no longer offers falls back to its default.
        $this->q1->prices()->where('price_unit', 'quarter')->delete();
        $this->assertEqualsWithDelta(150 + 120 + 150, $this->getJson('/api/manager/stats/income?year=2027')->json('totals.enrolled'), 0.001);
    }

    public function test_new_enrolments_and_renewals_keep_the_option(): void
    {
        $student = User::factory()->create();
        $this->actingAs($this->manager)->postJson('/api/manager/enrolments', [
            'user_id' => $student->id, 'dance_class_id' => $this->solo->id, 'term_id' => $this->q1->id, 'price_unit' => 'class',
        ])->assertJsonValidationErrors('price_unit');
        $this->postJson('/api/manager/enrolments', [
            'user_id' => $student->id, 'dance_class_id' => $this->solo->id, 'term_id' => $this->q1->id, 'price_unit' => 'quarter',
        ])->assertCreated()->assertJsonPath('data.price_unit', 'quarter');
        $this->enrol($this->lindy, 'Ana');

        // Q2 copies Q1's prices, so the quarter is still on offer; Q3 offers only a month.
        $q2 = $this->postJson('/api/manager/terms', ['name' => 'Q2', 'starts_on' => '2027-04-01', 'ends_on' => '2027-06-30', 'period' => 'quarterly'])->json();
        $this->postJson("/api/manager/terms/{$q2['id']}/renew", ['from_term_id' => $this->q1->id])->assertJsonPath('created', 2);
        $this->assertSame(['quarter', null], Enrolment::query()->where('term_id', $q2['id'])->orderBy('dance_class_id', 'desc')->pluck('price_unit')->map(fn ($u) => $u?->value)->all());

        $q3 = $this->makeTerm('Q3', '2027-07-01', '2027-09-30', 'quarterly', ['price_unit' => 'month']);
        $q3->prices()->create(['price_unit' => 'month', 'price' => 45]);
        $this->postJson("/api/manager/terms/{$q3->id}/renew", ['from_term_id' => $this->q1->id])->assertJsonPath('created', 2);
        $this->assertSame([null], Enrolment::query()->where('term_id', $q3->id)->pluck('price_unit')->unique()->values()->all());
    }

    public function test_a_change_of_class_in_later_terms_also_copes_with_a_dropped_price(): void
    {
        $ana = $this->enrol($this->lindy, 'Ana', 'month');
        $q2 = $this->makeTerm('Q2', '2027-04-01', '2027-06-30', 'quarterly', ['price_unit' => 'month']);
        $q2->prices()->create(['price_unit' => 'month', 'price' => 40]);
        // Q2 had a price by the quarter when they renewed.
        Enrolment::query()->create(['term_id' => $q2->id, 'price_unit' => 'quarter'] + $ana->only(['user_id', 'dance_class_id', 'role']));

        $this->actingAs($this->manager)->postJson("/api/manager/enrolments/{$ana->id}/move", ['dance_class_id' => $this->solo->id, 'later_terms' => true])->assertSuccessful();
        $this->assertNull(Enrolment::query()->where('dance_class_id', $this->solo->id)->where('term_id', $q2->id)->sole()->price_unit);
    }
}
