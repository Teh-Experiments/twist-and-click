<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\SessionVisitor;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * What coming to a single class costs, and what each visitor pays. Today is
 * Monday 2027-01-04; Lindy hop is on Tuesdays and Tango on Wednesdays, in a
 * term that goes on until the end of February.
 */
class VisitPricesTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private Term $winter;

    private DanceClass $lindy;

    private DanceClass $tango;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-02-28');
        $this->lindy = $this->makeClass();
        $this->tango = $this->makeClass('Tango', weekday: 3);
        app(SessionScheduler::class)->syncAll();
        $this->actingAs($this->manager);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function on(DanceClass $class, string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('date', $date)->firstOrFail();
    }

    private function add(string $name, ClassSession $to, array $data = [])
    {
        return $this->postJson("/api/manager/sessions/{$to->id}/visitors", $data + ['name' => $name, 'role' => 'leader']);
    }

    private function save(array $body)
    {
        return $this->putJson("/api/manager/terms/{$this->winter->id}/prices", $body + ['options' => [], 'classes' => []]);
    }

    public function test_a_term_has_a_price_for_a_single_class_and_a_class_its_own(): void
    {
        $res = $this->save(['visit_price' => 12, 'classes' => [
            ['dance_class_id' => $this->lindy->id, 'prices' => [], 'visit_price' => 15.5],
            ['dance_class_id' => $this->tango->id, 'prices' => [], 'visit_price' => null],
        ]])->assertOk()->assertJsonPath('visit_price', 12);
        $this->assertSame([15.5, null], [$res->json('classes.0.visit_price'), $res->json('classes.1.visit_price')]);
        $this->getJson('/api/manager/terms')->assertJsonPath('0.visit_price', 12);
        $this->getJson("/api/manager/sessions/{$this->on($this->lindy, '2027-01-05')->id}")->assertJsonPath('data.visit_price', 15.5);
        $this->getJson("/api/manager/sessions/{$this->on($this->tango, '2027-01-06')->id}")->assertJsonPath('data.visit_price', 12);

        // Not sent, they stay; sent empty, they go.
        $this->save([])->assertOk()->assertJsonPath('visit_price', 12)->assertJsonPath('classes.0.visit_price', 15.5);
        $this->save(['visit_price' => null])->assertOk()->assertJsonPath('visit_price', null)->assertJsonPath('classes.0.visit_price', null);
        $this->save(['visit_price' => -1])->assertJsonValidationErrors('visit_price');
    }

    public function test_the_list_of_terms_counts_the_classes_with_a_price_of_their_own_of_either_kind(): void
    {
        $count = fn () => $this->getJson('/api/manager/terms')->assertOk()->json('0.class_prices_count');
        $this->winter->visitPrices()->create(['price' => 12]);
        $this->assertSame(0, $count());
        $this->winter->visitPrices()->create(['dance_class_id' => $this->lindy->id, 'price' => 15]);
        $this->assertSame(1, $count());
        foreach (['month', 'quarter'] as $unit) {
            $this->winter->classPrices()->create(['dance_class_id' => $this->lindy->id, 'price_unit' => $unit, 'price' => 50]);
        }
        $this->assertSame(1, $count());
        $this->winter->classPrices()->create(['dance_class_id' => $this->tango->id, 'price_unit' => 'month', 'price' => 50]);
        $this->assertSame(2, $count());
    }

    public function test_a_new_term_starts_with_the_prices_for_a_single_class_of_the_one_before(): void
    {
        $this->winter->visitPrices()->createMany([['price' => 12], ['dance_class_id' => $this->lindy->id, 'price' => 15]]);
        $id = $this->postJson('/api/manager/terms', ['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'bimonthly'])->assertCreated()->json('id');
        $spring = Term::query()->findOrFail($id);
        $this->assertSame([15.0, 12.0], [$spring->visitPriceOf($this->lindy->id), $spring->visitPriceOf($this->tango->id)]);
    }

    public function test_without_one_a_single_class_costs_what_students_who_pay_per_class_owe(): void
    {
        $price = fn (DanceClass $class) => $this->winter->fresh()->visitPriceOf($class->id);
        $this->winter->prices()->create(['price_unit' => 'month', 'price' => 40]);
        $this->assertNull($price($this->lindy));
        $this->winter->prices()->create(['price_unit' => 'class', 'price' => 10]);
        $this->winter->classPrices()->create(['dance_class_id' => $this->tango->id, 'price_unit' => 'class', 'price' => 11]);
        $this->assertSame([10.0, 11.0], [$price($this->lindy), $price($this->tango)]);
        $this->winter->visitPrices()->create(['price' => 13]);
        $this->assertSame([13.0, 13.0], [$price($this->lindy), $price($this->tango)]);
    }

    public function test_a_manager_must_say_what_a_visitor_pays_only_when_the_class_has_no_price(): void
    {
        $tuesday = $this->on($this->lindy, '2027-01-05');
        $this->add('Ana', $tuesday)->assertJsonValidationErrors(['price' => 'This class has no price for a single class.']);
        $this->assertSame(0, SessionVisitor::query()->count());
        $this->add('Ana', $tuesday, ['price' => 0])->assertCreated();
        $this->add('Eva', $tuesday, ['price' => 9.5])->assertCreated();
        $this->winter->visitPrices()->create(['price' => 12]);
        $this->add('Inês', $tuesday)->assertCreated();
        $this->add('Rui', $tuesday, ['price' => -1])->assertJsonValidationErrors('price');
        $this->getJson("/api/manager/sessions/{$tuesday->id}")->assertJsonPath('data.visit_price', 12)
            ->assertJsonPath('data.visitors.0.price', 0)->assertJsonPath('data.visitors.1.price', 9.5)->assertJsonPath('data.visitors.2.price', null);
    }

    public function test_a_teacher_neither_sees_nor_sets_prices_and_a_manager_sets_it_later(): void
    {
        $teacher = User::factory()->teacher()->create(['teacher_scope' => 'assigned']);
        $this->lindy->teachers()->attach($teacher);
        $tuesday = $this->on($this->lindy, '2027-01-05');
        $id = $this->actingAs($teacher)->postJson("/api/teacher/sessions/{$tuesday->id}/visitors", ['name' => 'Inês', 'role' => 'leader', 'price' => 3])->assertCreated()->json('data.id');
        $seen = $this->getJson("/api/teacher/sessions/{$tuesday->id}")->assertOk()->json('data');
        $this->assertArrayNotHasKey('visit_price', $seen);
        $this->assertArrayNotHasKey('price', $seen['visitors'][0]);
        $this->assertNull(SessionVisitor::query()->sole()->price);
        $this->patchJson("/api/manager/visitors/{$id}", ['price' => 5])->assertForbidden();

        $this->actingAs($this->manager)->patchJson("/api/manager/visitors/{$id}", ['price' => null])->assertJsonValidationErrors('price');
        $this->patchJson("/api/manager/visitors/{$id}", [])->assertJsonValidationErrors('price');
        $this->patchJson("/api/manager/visitors/{$id}", ['price' => 5])->assertNoContent();
        $this->assertSame(5.0, SessionVisitor::query()->sole()->price);
        // Back to the class's price, once it has one.
        $this->winter->visitPrices()->create(['price' => 12]);
        $this->patchJson("/api/manager/visitors/{$id}", ['price' => null])->assertNoContent();
        $this->assertNull(SessionVisitor::query()->sole()->price);
    }

    public function test_the_income_counts_visitors_in_the_month_they_come_apart_from_the_students(): void
    {
        $this->winter->visitPrices()->create(['dance_class_id' => $this->lindy->id, 'price' => 15]);
        $this->add('Ana', $this->on($this->lindy, '2027-01-05'))->assertCreated();
        $this->add('Eva', $this->on($this->lindy, '2027-02-02'), ['price' => 10.5])->assertCreated();
        // Cancelled: nobody pays. No price yet: left out, and said.
        $cancelled = $this->on($this->lindy, '2027-01-12');
        $this->add('Leo', $cancelled)->assertCreated();
        $cancelled->update(['status' => 'cancelled']);
        $wednesday = $this->on($this->tango, '2027-01-13');
        $wednesday->visitors()->create(['name' => 'Rui', 'role' => 'leader']);

        $res = $this->getJson('/api/manager/stats/income?year=2027')->assertOk();
        $this->assertEquals([15, 10.5, 0], [$res->json('months.0.enrolled'), $res->json('months.1.enrolled'), $res->json('months.2.enrolled')]);
        $this->assertEquals([25.5, 0, 0], [$res->json('totals.enrolled'), $res->json('totals.projected'), $res->json('totals.students')]);
        $this->assertEquals(['count' => 3, 'income' => 25.5, 'unpriced' => 1, 'unpriced_session_id' => $wednesday->id], $res->json('terms.0.visitors'));
        $this->assertEquals(25.5, $res->json('terms.0.enrolled'));
        $this->assertCount(1, $res->json('classes'));
        $this->assertEquals([25.5, 0, 2], [$res->json('classes.0.enrolled'), $res->json('classes.0.students'), $res->json('classes.0.visitors')]);
        $this->assertEquals(25.5, collect($res->json('disciplines'))->sum('enrolled'));
        $this->getJson('/api/manager/stats/income?year=2026')->assertJsonPath('totals.enrolled', 0);
    }
}
