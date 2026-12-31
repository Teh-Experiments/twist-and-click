<?php

namespace Tests\Feature;

use App\Models\ClassCouple;
use App\Models\Term;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;

/** A price for the two of a couple together, and what each owes in Statistics > Income. */
class CouplePricesTest extends SmallSchoolTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // From the 1st, so months are whole; nothing held yet.
        CarbonImmutable::setTestNow('2026-12-30 10:00:00');
        $this->term->update(['starts_on' => '2027-01-01']);
        app(SessionScheduler::class)->syncAll();
    }

    private function savePrices(array $classes = [], array $extra = []): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}/prices", $extra + [
            'options' => [['price_unit' => 'month', 'price' => 50, 'couple_price' => 90], ['price_unit' => 'class', 'price' => 15]],
            'price_unit' => 'month', 'classes' => $classes,
        ])->assertOk()->assertJsonPath('options.0.couple_price', 90)->assertJsonPath('options.1.couple_price', null);
    }

    private function income(int $year = 2027): array
    {
        return $this->actingAs($this->manager)->getJson("/api/manager/stats/income?year={$year}")->assertOk()->json();
    }

    private function january(): float
    {
        return $this->income()['months'][0]['enrolled'];
    }

    public function test_a_role_change_is_one_enrolment_with_or_without_a_price(): void
    {
        $this->enrol($this->ana, 'follower')->update(['ends_on' => '2027-01-12']);
        $this->enrol($this->ana, 'leader')->update(['starts_on' => '2027-01-13']);
        $counts = fn () => array_intersect_key($this->income()['terms'][0], ['enrolments' => 0, 'unpriced' => 0]);
        $this->assertSame(['enrolments' => 1, 'unpriced' => 1], $counts());
        $this->savePrices();
        $this->assertSame(['enrolments' => 1, 'unpriced' => 0], $counts());
    }

    public function test_an_old_couple_is_not_expected_once_one_of_them_has_somebody_else(): void
    {
        foreach ([[$this->ana, 'leader'], [$this->ben, 'follower'], [$this->eva, 'follower']] as [$who, $role]) {
            $this->enrol($who, $role);
        }
        $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-02-20 10:00:00');
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-03-31', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();
        $this->putJson("/api/manager/terms/{$spring->id}/prices", ['options' => [['price_unit' => 'term', 'price' => 50, 'couple_price' => 80]], 'price_unit' => 'term', 'classes' => []])->assertOk();
        $next = fn () => array_values(array_intersect_key($this->income()['terms'][1], ['enrolled' => 0, 'projected' => 0, 'couples' => 0]));
        $this->assertEquals([0, 130, 1], $next());

        $this->enrol($this->ana, 'leader', term: $spring);
        $this->enrol($this->eva, 'follower', term: $spring);
        app(Couples::class)->link($this->lindy, $spring, $this->ana, $this->eva);
        // Ben is expected on his own.
        $this->assertEquals([80, 50, 1], $next());

        // And in the term after that, Ana still with Eva.
        $summer = Term::query()->create(['name' => 'Summer', 'starts_on' => '2027-04-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();
        $this->putJson("/api/manager/terms/{$summer->id}/prices", ['options' => [['price_unit' => 'term', 'price' => 50, 'couple_price' => 80]], 'price_unit' => 'term', 'classes' => []])->assertOk();
        $after = $this->income()['terms'][2];
        $this->assertEquals([130, 1], [$after['projected'], $after['couples']]);

        // She leaves Eva too: all three on their own.
        ClassCouple::query()->where('term_id', $spring->id)->update(['ends_on' => '2027-03-15']);
        $after = $this->income()['terms'][2];
        $this->assertEquals([150, 0], [$after['projected'], $after['couples']]);
    }

    public function test_each_of_a_couple_owes_half_the_price_for_two(): void
    {
        $this->savePrices();
        foreach ([[$this->ana, 'follower'], [$this->ben, 'leader'], [$this->eva, 'follower']] as [$who, $role]) {
            $this->enrol($who, $role);
        }
        $this->assertEqualsWithDelta(150, $this->january(), 0.01);
        $this->link($this->ana, $this->ben);
        $income = $this->income();
        $this->assertEqualsWithDelta(140, $income['months'][0]['enrolled'], 0.01);
        $this->assertSame(1, $income['terms'][0]['couples']);
        $this->assertSame([['price_unit' => 'month', 'students' => 3]], $income['terms'][0]['plans']);
    }

    public function test_a_way_to_pay_without_a_price_for_two_stays_as_it_was(): void
    {
        $this->savePrices();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader')->update(['price_unit' => 'class']);
        $this->link($this->ana, $this->ben);
        // Ana 45; Ben 15 for each of the 4 Tuesdays.
        $this->assertEqualsWithDelta(45 + 60, $this->january(), 0.01);
    }

    public function test_a_class_with_its_own_price_uses_its_own_price_for_two(): void
    {
        $prices = fn (?float $two) => [['dance_class_id' => $this->lindy->id, 'prices' => [['price_unit' => 'month', 'price' => 60, 'couple_price' => $two]]]];
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        $this->savePrices($prices(100));
        $this->assertEqualsWithDelta(100, $this->january(), 0.01);
        $this->savePrices($prices(null));
        $this->assertEqualsWithDelta(120, $this->january(), 0.01);
    }

    public function test_linked_mid_month_only_the_days_together_cost_less(): void
    {
        $this->savePrices();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->link($this->ana, $this->ben); // today
        $this->assertEqualsWithDelta(2 * (50 * 12 / 31 + 45 * 19 / 31), $this->january(), 0.02);
        $this->assertSame(2, $this->income()['terms'][0]['enrolments']);
    }

    public function test_a_class_taken_as_a_couple_stays_outside_the_bundles(): void
    {
        $bundles = ['bundles' => [['name' => 'Two', 'classes' => 2, 'prices' => [['price_unit' => 'month', 'price' => 80]]]]];
        $this->savePrices([], $bundles);
        foreach ([$this->lindy, $this->balboa] as $class) {
            $this->enrol($this->ana, 'follower', $class);
        }
        $this->enrol($this->ben, 'leader');
        // Ana: two classes for 80. Ben: 50.
        $this->assertEqualsWithDelta(130, $this->january(), 0.01);
        $this->link($this->ana, $this->ben);
        // Each 45 for Lindy hop, and Ana 50 for Balboa on its own.
        $this->assertEqualsWithDelta(140, $this->january(), 0.01);
    }

    public function test_the_next_term_counts_couples_who_would_both_renew(): void
    {
        $this->savePrices();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $this->postJson('/api/manager/terms', ['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly'])->assertCreated();
        $spring = Term::query()->where('name', 'Spring')->sole();
        // Copied with the rest of the prices.
        $this->assertEqualsWithDelta(90, $spring->prices()->where('price_unit', 'month')->sole()->couple_price, 0.001);
        $march = $this->income()['months'][2];
        $this->assertEqualsWithDelta(90, $march['enrolled'] + ($march['projected'] ?? 0) + ($march['expected'] ?? 0), 0.01, json_encode($march));
    }

    public function test_the_price_for_two_must_be_a_price(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}/prices", [
            'options' => [['price_unit' => 'month', 'price' => 50, 'couple_price' => -1]], 'price_unit' => 'month', 'classes' => [],
        ])->assertStatus(422);
    }

    public function test_a_couple_still_counts_as_one_when_only_one_of_them_has_renewed(): void
    {
        $this->savePrices();
        foreach ([[$this->ana, 'follower'], [$this->ben, 'leader'], [$this->eva, 'follower']] as [$who, $role]) {
            $this->enrol($who, $role);
        }
        $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        foreach ([['Spring', '2027-03-01', '2027-04-30'], ['Summer', '2027-05-01', '2027-06-30']] as [$name, $from, $to]) {
            $this->postJson('/api/manager/terms', ['name' => $name, 'starts_on' => $from, 'ends_on' => $to, 'period' => 'monthly'])->assertCreated();
        }
        $spring = Term::query()->where('name', 'Spring')->sole();
        $month = fn (int $m) => collect($this->income()['months'][$m - 1])->only(['enrolled', 'projected'])->map(fn ($x) => round($x))->values()->all();
        $this->assertSame([[0.0, 140.0], [0.0, 140.0]], [$month(3), $month(5)]);

        $this->enrol($this->ana, 'follower', term: $spring);
        $this->assertSame([[45.0, 95.0], [0.0, 140.0]], [$month(3), $month(5)]);
        $this->assertSame([1, 1, 1], array_column($this->income()['terms'], 'couples'));

        // Ben is not going on: Ana pays alone.
        $this->putJson("/api/manager/term-change/{$this->term->id}/students/{$this->ben->id}", ['going_on' => false])->assertOk();
        $this->assertSame([[50.0, 50.0], [0.0, 100.0]], [$month(3), $month(5)]);

        // Or he is, but each on their own there: the old link no longer counts.
        $this->enrol($this->ben, 'leader', term: $spring);
        $this->assertSame([[100.0, 50.0], [0.0, 150.0]], [$month(3), $month(5)]);
    }
}
