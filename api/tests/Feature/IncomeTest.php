<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Prices and the income they bring. Today is 10 February 2027: the first
 * quarter is running, the second and third have nobody enrolled yet.
 */
class IncomeTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private DanceClass $lindy;

    private DanceClass $solo;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->lindy = $this->makeClass(level: 'Open');
        $this->solo = $this->makeClass('Solo jazz', 'Open', 4, partnered: false);
    }

    private function enrol(DanceClass $class, Term $term, string $name, array $extra = []): User
    {
        $user = User::query()->where('name', $name)->first() ?? User::factory()->create(['name' => $name]);
        Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $class->id, 'term_id' => $term->id, 'role' => $class->discipline->partnered ? 'leader' : null] + $extra);

        return $user;
    }

    /** A term with its price options, the first one its default. */
    private function term(string $name, string $from, string $to, string $period, array $prices = []): Term
    {
        $term = Term::query()->create(['name' => $name, 'starts_on' => $from, 'ends_on' => $to, 'period' => $period, 'price_unit' => array_key_first($prices) ?? 'term']);
        foreach ($prices as $unit => $price) {
            $term->prices()->create(['price_unit' => $unit, 'price' => $price]);
        }

        return $term;
    }

    /** Make a term's only price this one. */
    private function price(Term $term, string $unit, float $price): void
    {
        $term->prices()->delete();
        $term->prices()->create(['price_unit' => $unit, 'price' => $price]);
        $term->update(['price_unit' => $unit]);
    }

    public function test_spreads_each_price_over_its_months_and_projects_renewals(): void
    {
        $q1 = $this->term('Q1', '2027-01-01', '2027-03-31', 'quarterly', ['term' => 90]);
        $q1->classPrices()->create(['dance_class_id' => $this->lindy->id, 'price_unit' => 'term', 'price' => 120]);
        $this->term('Q2', '2027-04-01', '2027-06-30', 'quarterly', ['term' => 100]);
        // No price yet: the projection keeps the prices of the term it renews from.
        $this->term('Q3', '2027-07-01', '2027-09-30', 'quarterly');

        $this->enrol($this->lindy, $q1, 'Ana');
        // A role change splits an enrolment: still one price.
        $this->enrol($this->lindy, $q1, 'Eva', ['ends_on' => '2027-01-31']);
        $this->enrol($this->lindy, $q1, 'Eva', ['role' => 'follower', 'starts_on' => '2027-02-01']);
        $this->enrol($this->solo, $q1, 'Ben');
        // Joined on 15 February: 45 of the term's 90 days.
        $this->enrol($this->solo, $q1, 'Cris', ['starts_on' => '2027-02-15']);
        // Left at the end of January, so does not renew either.
        $this->enrol($this->solo, $q1, 'Dan', ['ends_on' => '2027-01-31']);

        $res = $this->actingAs($this->manager)->getJson('/api/manager/stats/income?year=2027')->assertOk()
            ->assertJsonPath('currency', 'EUR')
            ->assertJsonPath('year', 2027)
            ->assertJsonPath('years', [2027]);

        $months = collect($res->json('months'))->keyBy('month');
        $this->assertCount(12, $months);
        // 2 × 120 × 31/90 + Ben 31 + Dan 31.
        $this->assertEqualsWithDelta(144.67, $months['2027-01']['enrolled'], 0.01);
        $this->assertEqualsWithDelta(116.67, $months['2027-02']['enrolled'], 0.01);
        $this->assertEqualsWithDelta(144.67, $months['2027-03']['enrolled'], 0.01);
        $this->assertSame(4, $months['2027-01']['students']);
        $this->assertSame(0.0, (float) $months['2027-01']['projected']);
        // Q2: Ana, Eva, Ben and Cris renew at 100 each, over 91 days.
        $this->assertEqualsWithDelta(400 * 30 / 91, $months['2027-04']['projected'], 0.01);
        $this->assertSame(0.0, (float) $months['2027-04']['enrolled']);
        $this->assertEqualsWithDelta(400, $months->only(['2027-04', '2027-05', '2027-06'])->sum('projected'), 0.03);
        // Q3 renews from Q1 too, at Q1's prices: 120 + 120 + 90 + 90.
        $this->assertEqualsWithDelta(420, $months->only(['2027-07', '2027-08', '2027-09'])->sum('projected'), 0.03);
        $this->assertSame(0.0, (float) $months['2027-12']['projected']);

        $this->assertEqualsWithDelta(406, $res->json('quarters.0.enrolled'), 0.001);
        $this->assertEqualsWithDelta(400, $res->json('quarters.1.projected'), 0.001);
        $this->assertSame(5, $res->json('quarters.0.students'));
        $this->assertEqualsWithDelta(406, $res->json('totals.enrolled'), 0.001);
        $this->assertEqualsWithDelta(820, $res->json('totals.projected'), 0.001);
        $this->assertSame(5, $res->json('totals.students'));

        $terms = collect($res->json('terms'))->keyBy('term.name');
        $this->assertEqualsWithDelta(406, $terms['Q1']['enrolled'], 0.01);
        $this->assertSame([5, 5, 0], [$terms['Q1']['students'], $terms['Q1']['enrolments'], $terms['Q1']['to_renew']]);
        $this->assertSame([0, 4], [$terms['Q2']['enrolments'], $terms['Q2']['to_renew']]);
        $this->assertEqualsWithDelta(400, $terms['Q2']['projected'], 0.01);
        // Eva's two enrolments are one student paying the term.
        $this->assertSame([['price_unit' => 'term', 'students' => 5]], $terms['Q1']['plans']);

        // Per discipline: each month's share, and the year in a fixed order (by id).
        $jan = collect($months['2027-01']['disciplines'])->keyBy('id');
        $this->assertEqualsWithDelta(240 * 31 / 90, $jan[$this->lindy->discipline_id]['enrolled'], 0.01);
        $this->assertEqualsWithDelta(62, $jan[$this->solo->discipline_id]['enrolled'], 0.01);
        $this->assertSame([], $months['2027-12']['disciplines']);
        $disciplines = $res->json('disciplines');
        $this->assertSame(['Lindy hop', 'Solo jazz'], array_column($disciplines, 'name'));
        $this->assertEqualsWithDelta(240, $disciplines[0]['enrolled'], 0.01);
        $this->assertEqualsWithDelta(440, $disciplines[0]['projected'], 0.03);
        $this->assertEqualsWithDelta(166, $disciplines[1]['enrolled'], 0.01);
        $this->assertSame(2, $disciplines[0]['students']);

        $classes = $res->json('classes');
        $this->assertSame($this->lindy->id, $classes[0]['class']['id']);
        $this->assertEqualsWithDelta(240, $classes[0]['enrolled'], 0.01);
        $this->assertEqualsWithDelta(200 + 240, $classes[0]['projected'], 0.03);
        $this->assertSame(2, $classes[0]['students']);
    }

    public function test_who_has_not_renewed_yet_is_expected_beside_who_has(): void
    {
        $q1 = $this->term('Q1', '2027-01-01', '2027-03-31', 'quarterly', ['term' => 90]);
        $q2 = $this->term('Q2', '2027-04-01', '2027-06-30', 'quarterly', ['term' => 100]);
        $this->term('Q3', '2027-07-01', '2027-09-30', 'quarterly', ['term' => 100]);
        foreach (['Ana', 'Ben', 'Cris', 'Dan'] as $name) {
            $this->enrol($this->solo, $q1, $name);
        }
        $ana = $this->enrol($this->solo, $q2, 'Ana');
        // Somebody new, and one who said they will not go on.
        $this->enrol($this->solo, $q2, 'Eva');
        $dan = User::query()->where('name', 'Dan')->sole();
        $this->actingAs($this->manager)->putJson("/api/manager/term-change/{$q1->id}/students/{$dan->id}", ['going_on' => false])->assertOk();

        $res = $this->getJson('/api/manager/stats/income?year=2027')->assertOk();
        $terms = collect($res->json('terms'))->keyBy('term.name');
        // Ana and Eva are in; Ben and Cris are expected.
        $this->assertSame([2, 2, 2], [$terms['Q2']['students'], $terms['Q2']['enrolments'], $terms['Q2']['to_renew']]);
        $this->assertEqualsWithDelta(200, $terms['Q2']['enrolled'], 0.01);
        $this->assertEqualsWithDelta(200, $terms['Q2']['projected'], 0.01);
        $may = collect($res->json('months'))->firstWhere('month', '2027-05');
        $this->assertSame([4, 2], [$may['students'], $may['confirmed']]);
        // One early sign-up does not make the terms after it look empty: all four go on.
        $this->assertSame([0, 4], [$terms['Q3']['enrolments'], $terms['Q3']['to_renew']]);
        $this->assertEqualsWithDelta(400, $terms['Q3']['projected'], 0.01);

        // Leaving the new term is not a renewal still to come.
        Enrolment::query()->where('term_id', $q2->id)->where('user_id', $ana->id)->update(['ends_on' => '2027-04-30']);
        $terms = collect($this->getJson('/api/manager/stats/income?year=2027')->json('terms'))->keyBy('term.name');
        $this->assertSame([2, 3], [$terms['Q2']['to_renew'], $terms['Q3']['to_renew']]);
    }

    public function test_prices_can_be_per_quarter_month_week_or_class_date(): void
    {
        // A two-month term from 1 February to 31 March (28 + 31 days).
        // Dates are made from today on, so make them before the term starts.
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $term = $this->term('Spring', '2027-02-01', '2027-03-31', 'bimonthly', ['month' => 30]);
        app(SessionScheduler::class)->syncTerm($term);
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $this->enrol($this->solo, $term, 'Ben');
        // Joins on 15 March: 17 of March's 31 days.
        $this->enrol($this->solo, $term, 'Cris', ['starts_on' => '2027-03-15']);
        $income = fn () => collect($this->actingAs($this->manager)->getJson('/api/manager/stats/income?year=2027')->json('months'))->keyBy('month');

        $m = $income();
        $this->assertEqualsWithDelta(30, $m['2027-02']['enrolled'], 0.001);
        $this->assertEqualsWithDelta(30 + 30 * 17 / 31, $m['2027-03']['enrolled'], 0.01);

        // A quarter is 90 days (Jan–Mar 2027): February owes 28 of them.
        $this->price($term, 'quarter', 90);
        $m = $income();
        $this->assertEqualsWithDelta(28, $m['2027-02']['enrolled'], 0.001);
        $this->assertEqualsWithDelta(31 + 17, $m['2027-03']['enrolled'], 0.001);

        $this->price($term, 'week', 7);
        $this->assertEqualsWithDelta(28, $income()['2027-02']['enrolled'], 0.001);

        // Each Thursday held: four in February, four in March (Cris: 18 and 25 March).
        $this->price($term, 'class', 10);
        $term->sessions()->where('date', '2027-02-25')->update(['status' => 'cancelled']);
        $m = $income();
        $this->assertEqualsWithDelta(30, $m['2027-02']['enrolled'], 0.001);
        $this->assertEqualsWithDelta(40 + 20, $m['2027-03']['enrolled'], 0.001);
        $this->getJson('/api/manager/stats/income?year=2027')->assertJsonPath('terms.0.term.price_unit', 'class');

        // On a pause for 4 and 11 March, Ben doesn't pay for them; by the month he pays the same.
        StudentPause::query()->create(['user_id' => User::query()->where('name', 'Ben')->sole()->id, 'starts_on' => '2027-03-01', 'ends_on' => '2027-03-14']);
        $this->assertEqualsWithDelta(20 + 20, $income()['2027-03']['enrolled'], 0.001);
        $this->price($term, 'month', 30);
        $this->assertEqualsWithDelta(30 + 30 * 17 / 31, $income()['2027-03']['enrolled'], 0.01);
    }

    public function test_enrolments_without_any_price_are_counted_apart(): void
    {
        $jan = $this->term('Jan', '2027-01-01', '2027-01-31', 'monthly', ['month' => 40]);
        $this->enrol($this->lindy, $jan, 'Ana');
        $feb = $this->term('Feb', '2027-02-01', '2027-02-28', 'monthly');
        $this->enrol($this->solo, $feb, 'Ben');
        // Ana goes to two classes: one student with two enrolments.
        $this->enrol($this->lindy, $feb, 'Ana');
        $this->enrol($this->solo, $feb, 'Ana');

        $res = $this->actingAs($this->manager)->getJson('/api/manager/stats/income')->assertOk()
            ->assertJsonPath('terms.1.unpriced', 3)
            ->assertJsonPath('terms.1.enrolments', 3)
            ->assertJsonPath('terms.1.students', 2)
            ->assertJsonPath('terms.1.plans', [])
            ->assertJsonPath('terms.0.unpriced', 0)
            ->assertJsonPath('months.1.month', '2027-02');
        $this->assertEqualsWithDelta(40, $res->json('months.0.enrolled'), 0.001);
        $this->assertSame(0.0, (float) $res->json('months.1.enrolled'));
        $this->assertSame(0, $res->json('months.1.students'));
    }

    public function test_a_term_that_already_started_is_never_projected(): void
    {
        $dec = $this->term('Dec', '2026-12-01', '2026-12-31', 'monthly', ['term' => 40]);
        $this->enrol($this->solo, $dec, 'Ben');
        $this->term('Feb', '2027-02-01', '2027-02-28', 'monthly', ['term' => 40]);

        $res = $this->actingAs($this->manager)->getJson('/api/manager/stats/income?year=2027')->assertOk()
            ->assertJsonPath('terms.0.to_renew', 0)
            ->assertJsonPath('terms.0.enrolments', 0)
            ->assertJsonPath('years', [2026, 2027]);
        $this->assertSame(0.0, (float) $res->json('months.1.projected'));
        // The term's whole price lands in its year: a 2026 term counts in 2026.
        $this->assertEqualsWithDelta(40, $this->getJson('/api/manager/stats/income?year=2026')->json('months.11.enrolled'), 0.001);
    }

    public function test_term_prices_are_set_and_copied_to_the_next_term(): void
    {
        $this->actingAs($this->manager);
        $q1 = $this->postJson('/api/manager/terms', ['name' => 'Q1', 'starts_on' => '2027-01-01', 'ends_on' => '2027-03-31', 'period' => 'quarterly'])
            ->assertCreated()->assertJsonPath('prices', []);

        $this->getJson("/api/manager/terms/{$q1['id']}/prices")->assertOk()
            ->assertJsonPath('options', [])
            ->assertJsonCount(2, 'classes')
            ->assertJsonPath('classes.0.prices', []);

        $this->putJson("/api/manager/terms/{$q1['id']}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 50], ['price_unit' => 'quarter', 'price' => 140]],
            'price_unit' => 'quarter',
            'classes' => [
                // The weekly price is for an option the term does not offer: dropped.
                ['dance_class_id' => $this->lindy->id, 'prices' => [['price_unit' => 'month', 'price' => 60], ['price_unit' => 'week', 'price' => 15]]],
                ['dance_class_id' => $this->solo->id, 'prices' => [['price_unit' => 'month', 'price' => null]]],
            ],
        ])->assertOk()
            ->assertJsonPath('term.price_unit', 'quarter')
            ->assertJsonPath('options', [['price_unit' => 'month', 'price' => 50, 'couple_price' => null], ['price_unit' => 'quarter', 'price' => 140, 'couple_price' => null]])
            ->assertJsonPath('classes.0.class.id', $this->lindy->id)
            ->assertJsonPath('classes.0.prices', [['price_unit' => 'month', 'price' => 60, 'couple_price' => null]])
            ->assertJsonPath('classes.1.prices', []);

        $this->getJson('/api/manager/terms')->assertJsonPath('0.class_prices_count', 1)
            ->assertJsonPath('0.class_prices.0.dance_class_id', $this->lindy->id)->assertJsonPath('0.class_prices.0.price', 60)
            ->assertJsonPath('0.prices.1', ['price_unit' => 'quarter', 'price' => 140, 'couple_price' => null]);

        // No default given: the first option.
        $this->putJson("/api/manager/terms/{$q1['id']}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 50], ['price_unit' => 'quarter', 'price' => 140]],
            'classes' => [['dance_class_id' => $this->lindy->id, 'prices' => [['price_unit' => 'quarter', 'price' => 170]]]],
        ])->assertOk()->assertJsonPath('term.price_unit', 'month');

        $q2 = $this->postJson('/api/manager/terms', ['name' => 'Q2', 'starts_on' => '2027-04-01', 'ends_on' => '2027-06-30', 'period' => 'quarterly'])
            ->assertCreated()->assertJsonPath('price_unit', 'month')->assertJsonCount(2, 'prices');
        $this->getJson("/api/manager/terms/{$q2['id']}/prices")
            ->assertJsonPath('classes.0.prices', [['price_unit' => 'quarter', 'price' => 170, 'couple_price' => null]]);
    }

    public function test_prices_must_be_amounts_and_only_managers_see_income(): void
    {
        $term = $this->term('Q1', '2027-01-01', '2027-03-31', 'quarterly');
        $this->actingAs($this->manager)
            ->putJson("/api/manager/terms/{$term->id}/prices", [
                'options' => [['price_unit' => 'month', 'price' => -1], ['price_unit' => 'month', 'price' => 2]],
                'classes' => [['dance_class_id' => 999, 'prices' => [['price_unit' => 'month', 'price' => 'x']]]],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['options.0.price', 'options.1.price_unit', 'classes.0.dance_class_id', 'classes.0.prices.0.price']);
        $this->putJson("/api/manager/terms/{$term->id}/prices", ['options' => [['price_unit' => 'year', 'price' => 1]], 'classes' => []])
            ->assertJsonValidationErrors('options.0.price_unit');
        // The default must be one of the options.
        $this->putJson("/api/manager/terms/{$term->id}/prices", ['options' => [['price_unit' => 'month', 'price' => 1]], 'price_unit' => 'week', 'classes' => []])
            ->assertJsonValidationErrors('price_unit');
        $this->getJson('/api/manager/stats/income?year=1900')->assertUnprocessable();

        $this->actingAs(User::factory()->create())->getJson('/api/manager/stats/income')->assertForbidden();
    }

    public function test_currency_is_a_setting_shared_with_the_app(): void
    {
        $this->getJson('/api/session')->assertJsonPath('school.currency', 'EUR');
        $this->actingAs($this->manager)
            ->putJson('/api/manager/settings', ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'currency' => 'usd'])
            ->assertJsonValidationErrors('currency');
        $this->putJson('/api/manager/settings', ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'currency' => 'USD'])
            ->assertOk()->assertJsonPath('currency', 'USD');
        $this->getJson('/api/session')->assertJsonPath('school.currency', 'USD');
        $this->getJson('/api/manager/stats/income')->assertJsonPath('currency', 'USD');
    }
}
