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

/**
 * Bundles: a price for several weekly classes taken together (Mini 1 class
 * 45 a month, Regular 2 for 80, Pass 3 for 111). Today is 10 February 2027, in a term from January to March.
 */
class BundlePricesTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    /** @var list<DanceClass> */
    private array $classes = [];

    private Term $term;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $this->makeSchool(['school_name' => 'Swing Lab']);
        $this->manager = User::factory()->manager()->create();
        foreach ([1, 2, 3, 4, 5] as $weekday) {
            $this->classes[] = $this->makeClass('Solo jazz', 'Open', $weekday, partnered: false);
        }
        $this->term = $this->makeTerm('T2', '2027-01-01', '2027-03-31', 'quarterly', ['price_unit' => 'month']);
        $this->term->prices()->createMany([['price_unit' => 'month', 'price' => 45], ['price_unit' => 'term', 'price' => 120]]);
    }

    private function saveBundles(array $extra = []): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 45], ['price_unit' => 'term', 'price' => 120]],
            'price_unit' => 'month',
            'classes' => [],
            'bundles' => [
                ['name' => 'Mini', 'classes' => 1, 'prices' => [['price_unit' => 'month', 'price' => 45], ['price_unit' => 'term', 'price' => 120]]],
                ['name' => 'Regular', 'classes' => 2, 'prices' => [['price_unit' => 'month', 'price' => 80], ['price_unit' => 'term', 'price' => 216]]],
                ['name' => 'Pass', 'classes' => 3, 'prices' => [['price_unit' => 'month', 'price' => 111], ['price_unit' => 'term', 'price' => 300]]],
            ],
        ] + $extra)->assertOk();
    }

    private function enrol(string $name, array $classes, array $extra = []): User
    {
        $user = User::factory()->create(['name' => $name]);
        foreach ($classes as $i) {
            Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $this->classes[$i]->id, 'term_id' => $this->term->id] + $extra);
        }

        return $user;
    }

    public function test_a_bundle_has_no_price_per_class_date(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 45], ['price_unit' => 'class', 'price' => 12]], 'price_unit' => 'class', 'classes' => [],
            'bundles' => [['name' => 'Pass', 'classes' => 3, 'prices' => [['price_unit' => 'class', 'price' => 9]]]],
        ])->assertUnprocessable()->assertJsonValidationErrors(['bundles.0.prices.0.price_unit']);
    }

    public function test_bundles_are_saved_with_the_prices_and_shown_grouped(): void
    {
        $this->saveBundles();
        $res = $this->getJson("/api/manager/terms/{$this->term->id}/prices")->assertOk();
        $res->assertJsonCount(3, 'bundles')
            ->assertJsonPath('bundles.1.name', 'Regular')
            ->assertJsonPath('bundles.1.classes', 2)
            ->assertJsonPath('bundles.1.prices.0.price_unit', 'month')
            ->assertJsonPath('bundles.1.prices.0.price', 80)
            ->assertJsonPath('bundles.1.prices.1.price', 216);
        // The terms, and the class lists for enrolling, have them one by one.
        $this->getJson('/api/manager/terms')->assertOk()->assertJsonPath('0.bundles.0.classes', 1);
        $this->getJson("/api/manager/terms/{$this->term->id}/enrolments")->assertOk();

        // Saving prices without bundles keeps them; an empty list removes them.
        $this->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 60]], 'classes' => [],
        ])->assertOk()->assertJsonCount(3, 'bundles')
            // A bundle's price for an option the term stopped offering goes.
            ->assertJsonCount(1, 'bundles.0.prices');
        $this->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 60]], 'classes' => [], 'bundles' => [],
        ])->assertOk()->assertJsonCount(0, 'bundles');
    }

    public function test_bundles_are_checked(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 45]], 'classes' => [],
            'bundles' => [
                ['name' => 'A', 'classes' => 2, 'prices' => []],
                ['name' => 'B', 'classes' => 2, 'prices' => []],
                ['name' => '', 'classes' => 9, 'prices' => [['price_unit' => 'month', 'price' => -1]]],
            ],
        ])->assertJsonValidationErrors(['bundles.1.classes', 'bundles.2.name', 'bundles.2.classes', 'bundles.2.prices.0.price']);
    }

    public function test_a_new_term_copies_the_bundles(): void
    {
        $this->saveBundles();
        $next = $this->postJson('/api/manager/terms', ['name' => 'T3', 'starts_on' => '2027-04-01', 'ends_on' => '2027-06-30', 'period' => 'quarterly'])
            ->assertCreated();
        $this->assertSame(6, Term::query()->find($next->json('id'))->bundles()->count());
    }

    public function test_income_charges_each_student_the_bundle_for_their_classes(): void
    {
        $this->saveBundles();
        $this->enrol('One', [0]);
        $this->enrol('Two', [0, 1]);
        $this->enrol('Three', [0, 1, 2]);
        // Five classes: a Pass (3) and a Regular (2).
        $this->enrol('Five', [0, 1, 2, 3, 4]);
        // Pays the term at once: Regular, 216 for the term.
        $this->enrol('Term', [3, 4], ['price_unit' => 'term']);

        $res = $this->getJson('/api/manager/stats/income?year=2027')->assertOk();
        // Each month: 45 + 80 + 111 + (111 + 80), and 216 for the term spread over its 90 days.
        $this->assertEqualsWithDelta(427 + 216 * 31 / 90, $res->json('months.0.enrolled'), 0.01);
        $this->assertEqualsWithDelta(3 * 427 + 216, $res->json('terms.0.enrolled'), 0.01);
        $bundles = collect($res->json('terms.0.bundles'))->pluck('students', 'name')->all();
        $this->assertSame(['Mini' => 1, 'Regular' => 3, 'Pass' => 2], $bundles);
        $this->assertCount(3, $res->json('terms.0.term.bundles'));
        // The bundle's price is shared among its classes: the first class gets 45 + 80/2 + 111/3 + 191/5 a month.
        $byClass = collect($res->json('classes'))->mapWithKeys(fn ($c) => [$c['class']['id'] => $c['enrolled']]);
        $this->assertEqualsWithDelta(3 * (45 + 40 + 37 + 38.2), $byClass[$this->classes[0]->id], 0.01);
        $this->assertEqualsWithDelta(3 * 427 + 216, $byClass->sum(), 0.01);
    }

    public function test_a_class_with_its_own_price_stays_out_of_the_bundle(): void
    {
        $this->saveBundles();
        // An Iniciación class at 40 a month, on its own.
        $this->term->classPrices()->create(['dance_class_id' => $this->classes[4]->id, 'price_unit' => 'month', 'price' => 40]);
        $this->enrol('Ana', [3, 4]);

        $res = $this->getJson('/api/manager/stats/income?year=2027')->assertOk();
        $this->assertEqualsWithDelta(45 + 40, $res->json('months.0.enrolled'), 0.01);
        $this->assertSame([['name' => 'Mini', 'students' => 1]], $res->json('terms.0.bundles'));
    }

    public function test_a_second_class_mid_term_moves_the_student_to_the_bigger_bundle(): void
    {
        $this->saveBundles();
        $ana = $this->enrol('Ana', [0]);
        Enrolment::query()->create(['user_id' => $ana->id, 'dance_class_id' => $this->classes[1]->id, 'term_id' => $this->term->id, 'starts_on' => '2027-02-01']);

        $res = $this->getJson('/api/manager/stats/income?year=2027')->assertOk();
        $this->assertEqualsWithDelta(45, $res->json('months.0.enrolled'), 0.01);
        $this->assertEqualsWithDelta(80, $res->json('months.1.enrolled'), 0.01);
        $this->assertSame(['Mini', 'Regular'], collect($res->json('terms.0.bundles'))->pluck('name')->sort()->values()->all());
    }

    public function test_without_a_bundle_for_one_class_each_class_left_pays_the_term_price(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 45]], 'classes' => [],
            'bundles' => [['name' => 'Regular', 'classes' => 2, 'prices' => [['price_unit' => 'month', 'price' => 80]]]],
        ])->assertOk();
        $this->enrol('Ana', [0, 1, 2]);

        $res = $this->getJson('/api/manager/stats/income?year=2027')->assertOk();
        $this->assertEqualsWithDelta(80 + 45, $res->json('months.0.enrolled'), 0.01);
    }

    public function test_who_pays_two_classes_in_two_ways_owes_the_same_whatever_the_order(): void
    {
        $this->saveBundles();
        $months = [];
        foreach ([[0, 1], [1, 0]] as $order) {
            Enrolment::query()->delete();
            $user = User::factory()->create();
            // The first class pays the whole term; the second, from February, by the month.
            $rows = [['price_unit' => 'term'], ['price_unit' => 'month', 'starts_on' => '2027-02-01']];
            foreach ($order as $i) {
                Enrolment::query()->create($rows[$i] + ['user_id' => $user->id, 'dance_class_id' => $this->classes[$i]->id, 'term_id' => $this->term->id]);
            }
            $months[] = array_column($this->getJson('/api/manager/stats/income?year=2027')->json('months'), 'enrolled');
        }
        $this->assertSame($months[0], $months[1]);
        $this->assertEqualsWithDelta(120 * 31 / 90, $months[0][0], 0.01);
        $this->assertEqualsWithDelta(216 * 28 / 90, $months[0][1], 0.01);
    }

    public function test_a_place_already_given_does_not_confirm_the_classes_still_to_renew(): void
    {
        $this->saveBundles();
        $ana = $this->enrol('Ana', [0, 1]);
        $next = $this->makeTerm('Spring', '2027-04-01', '2027-06-30', 'quarterly', ['price_unit' => 'month']);
        $next->prices()->create(['price_unit' => 'month', 'price' => 45]);
        foreach (['Regular' => [2, 80], 'Pass' => [3, 111]] as $name => [$classes, $price]) {
            $next->bundles()->create(['name' => $name, 'classes' => $classes, 'price_unit' => 'month', 'price' => $price]);
        }
        // From a waiting list, in a third class.
        Enrolment::query()->create(['user_id' => $ana->id, 'dance_class_id' => $this->classes[2]->id, 'term_id' => $next->id, 'from_waitlist' => true]);

        $spring = collect($this->actingAs($this->manager)->getJson('/api/manager/stats/income?year=2027')->assertOk()->json('terms'))->firstWhere('term.name', 'Spring');
        // The three together are 111 a month for three months: a third of it is sure.
        $this->assertSame(2, $spring['to_renew']);
        $this->assertEqualsWithDelta(111, $spring['enrolled'], 0.01);
        $this->assertEqualsWithDelta(222, $spring['projected'], 0.01);
    }

    /**
     * The classes a bundle is charged for on the student's page, by their place in $rows.
     *
     * @param  list<array<string, mixed>>  $rows  `class`: which of the five
     * @return list<int>
     */
    private function bundled(array $rows): array
    {
        $user = User::factory()->create();
        foreach ($rows as $i => $row) {
            $ids[] = Enrolment::query()->create(collect($row)->except('class')->all()
                + ['user_id' => $user->id, 'dance_class_id' => $this->classes[$row['class'] ?? $i]->id, 'term_id' => $this->term->id])->id;
        }
        $said = collect($this->actingAs($this->manager)->getJson("/api/manager/students/{$user->id}")->assertOk()->json('data.enrolments'))->pluck('bundled', 'id');

        return array_values(array_filter(array_keys($rows), fn (int $i) => $said[$ids[$i]]));
    }

    public function test_the_student_page_says_which_classes_a_bundle_is_charged_for(): void
    {
        $this->assertSame([], $this->bundled([[], []]), 'The term has no bundles yet.');
        $this->term->bundles()->createMany([
            ['name' => 'Two', 'classes' => 2, 'price_unit' => 'month', 'price' => 80],
            ['name' => 'Three', 'classes' => 3, 'price_unit' => 'term', 'price' => 300],
        ]);

        $this->assertSame([], $this->bundled([[]]));
        // Together however each is paid, in the way of paying of the first they joined.
        $this->assertSame([0, 1], $this->bundled([['price_unit' => 'month'], ['price_unit' => 'term', 'starts_on' => '2027-01-10']]));
        $this->assertSame([], $this->bundled([['price_unit' => 'term'], ['price_unit' => 'month', 'starts_on' => '2027-01-10']]));
        // Also after a change of role in it.
        $this->assertSame([0, 1, 2], $this->bundled([
            ['ends_on' => '2027-02-15'], ['class' => 0, 'starts_on' => '2027-02-16'], ['price_unit' => 'term', 'starts_on' => '2027-01-10'],
        ]));
        // One ends before the other begins, or both were together only before today.
        $this->assertSame([], $this->bundled([['ends_on' => '2027-02-20'], ['starts_on' => '2027-02-21']]));
        $this->assertSame([0, 1], $this->bundled([['ends_on' => '2027-02-20'], ['starts_on' => '2027-02-20']]));
        $this->assertSame([], $this->bundled([['ends_on' => '2027-02-09'], []]));
        // A class with its own price stays out.
        $this->term->classPrices()->create(['dance_class_id' => $this->classes[1]->id, 'price_unit' => 'month', 'price' => 40]);
        $this->assertSame([], $this->bundled([[], []]));
        $this->assertSame([0, 2], $this->bundled([[], [], []]));

        CarbonImmutable::setTestNow('2027-04-10 10:00:00');
        $this->assertSame([], $this->bundled([[], ['class' => 2]]), 'The term is over.');
    }
}
