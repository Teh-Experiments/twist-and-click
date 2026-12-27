<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** The students who bring in the most. Today is 10 February 2027, in a winter term that began in November. */
class TopStudentsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private DanceClass $lindy;

    private DanceClass $solo;

    private Term $winter;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->lindy = $this->makeClass();
        $this->solo = $this->makeClass('Solo jazz', 'Open', 4, partnered: false);
        // 120 days: 61 of them in 2026 and 59 in 2027.
        $this->winter = $this->makeTerm('Winter', '2026-11-01', '2027-02-28');
        $this->winter->prices()->create(['price_unit' => 'term', 'price' => 120]);
    }

    private function enrol(DanceClass $class, string $name, array $extra = [], ?Term $term = null): User
    {
        $user = User::query()->where('name', $name)->first() ?? User::factory()->create(['name' => $name]);
        Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $class->id, 'term_id' => ($term ?? $this->winter)->id, 'role' => $class->discipline->partnered ? 'leader' : null] + $extra);

        return $user;
    }

    private function top(string $query = ''): array
    {
        return $this->actingAs($this->manager)->getJson('/api/manager/stats/top-students'.$query)->assertOk()->json();
    }

    public function test_adds_up_each_students_classes_in_a_year_or_in_the_whole_term(): void
    {
        $ana = $this->enrol($this->lindy, 'Ana');
        $this->enrol($this->solo, 'Ana');
        // A role change splits an enrolment: still one.
        $this->enrol($this->lindy, 'Ben', ['ends_on' => '2027-01-31']);
        $this->enrol($this->lindy, 'Ben', ['starts_on' => '2027-02-01', 'role' => 'follower']);
        app(SessionScheduler::class)->syncAll();

        $year = $this->top();
        $this->assertSame('EUR', $year['currency']);
        $this->assertSame(['Ana', 'Ben'], array_column($year['data'], 'name'));
        $this->assertSame([118.0, 59.0], array_map(floatval(...), array_column($year['data'], 'enrolled')));
        $this->assertSame([2, 1], array_column($year['data'], 'enrolments'));
        $this->assertSame($ana->id, $year['data'][0]['user_id']);
        $this->assertSame([122.0, 61.0], array_map(floatval(...), array_column($this->top('?year=2026')['data'], 'enrolled')));

        $term = $this->top('?term_id='.$this->winter->id);
        $this->assertSame([240.0, 120.0], array_map(floatval(...), array_column($term['data'], 'enrolled')));
        $this->assertSame([2, 1], array_column($term['data'], 'enrolments'));
        $this->assertSame([], $this->top('?year=2025')['data']);
    }

    public function test_adds_up_to_the_income_of_the_same_year(): void
    {
        $this->winter->prices()->first()->update(['couple_price' => 200]);
        $this->winter->bundles()->create(['name' => 'Two', 'classes' => 2, 'price_unit' => 'term', 'price' => 180]);
        $this->makeTerm('Spring', '2027-03-01', '2027-05-31');
        $ana = $this->enrol($this->lindy, 'Ana');
        $ben = $this->enrol($this->lindy, 'Ben', ['role' => 'follower']);
        ClassCouple::query()->create(['term_id' => $this->winter->id, 'dance_class_id' => $this->lindy->id, 'first_user_id' => $ana->id, 'second_user_id' => $ben->id]);
        $this->enrol($this->lindy, 'Cris');
        $this->enrol($this->solo, 'Cris');
        app(SessionScheduler::class)->syncAll();

        $term = collect($this->top('?term_id='.$this->winter->id)['data'])->pluck('enrolled', 'name');
        // Half of the couple's price each, and the bundle for two classes.
        $this->assertEquals(['Cris' => 180, 'Ana' => 100, 'Ben' => 100], $term->all());

        $income = $this->getJson('/api/manager/stats/income?year=2027')->json('totals');
        $rows = collect($this->top('?year=2027')['data']);
        $this->assertGreaterThan(0, $income['projected']);
        $this->assertEqualsWithDelta($income['enrolled'], $rows->sum('enrolled'), 0.02);
        $this->assertEqualsWithDelta($income['projected'], $rows->sum('projected'), 0.02);
    }

    public function test_says_how_often_each_came_and_who_may_be_drifting_away(): void
    {
        $ana = $this->enrol($this->lindy, 'Ana');
        $this->enrol($this->lindy, 'Ben');
        // Dates are only made from today on: made before the term, and looked at now.
        CarbonImmutable::setTestNow('2026-10-30 10:00:00');
        app(SessionScheduler::class)->syncAll();
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $held = ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('starts_at', '<=', CarbonImmutable::now())->orderByDesc('starts_at')->get();
        $this->assertCount(15, $held);
        foreach ($held->take(3) as $session) {
            Absence::query()->create(['class_session_id' => $session->id, 'user_id' => $ana->id, 'late' => false, 'noticed_at' => $session->starts_at->subDay()]);
        }

        $rows = collect($this->top('?term_id='.$this->winter->id)['data'])->keyBy('name');
        $this->assertSame(0.8, $rows['Ana']['attendance']);
        $this->assertSame(['kind' => 'missed_row', 'count' => 3], $rows['Ana']['drifting']);
        $this->assertSame(1, (int) $rows['Ben']['attendance']);
        $this->assertNull($rows['Ben']['drifting']);
        // Only the six classes of this year.
        $this->assertSame(0.5, $this->top()['data'][0]['attendance']);
    }

    public function test_lists_ten_and_says_how_many_more_bring_in_as_much_as_the_last(): void
    {
        foreach (range(1, 12) as $n) {
            $this->enrol($this->lindy, sprintf('Student %02d', $n));
        }
        $this->enrol($this->solo, 'Student 12');
        app(SessionScheduler::class)->syncAll();

        $top = $this->top();
        $this->assertCount(10, $top['data']);
        $this->assertSame(['Student 12', 'Student 01'], array_slice(array_column($top['data'], 'name'), 0, 2));
        $this->assertSame(2, $top['tied']);
    }

    public function test_leaves_out_who_owes_nothing_or_had_their_data_deleted_and_marks_who_left(): void
    {
        $this->enrol($this->lindy, 'Gone')->forceFill(['active' => false, 'erased_at' => CarbonImmutable::now()])->save();
        $this->enrol($this->lindy, 'Left')->update(['active' => false]);
        $this->winter->classPrices()->create(['dance_class_id' => $this->solo->id, 'price_unit' => 'term', 'price' => 0]);
        $this->enrol($this->solo, 'Free');
        app(SessionScheduler::class)->syncAll();

        $top = $this->top();
        $this->assertSame([['Left', false]], array_map(fn (array $r) => [$r['name'], $r['active']], $top['data']));
        $this->assertSame(0, $top['tied']);
    }

    public function test_only_managers_see_it(): void
    {
        $this->getJson('/api/manager/stats/top-students')->assertUnauthorized();
        $this->actingAs(User::factory()->teacher()->create())->getJson('/api/manager/stats/top-students')->assertForbidden();
        $this->actingAs(User::factory()->create())->getJson('/api/manager/stats/top-students')->assertForbidden();
        $this->actingAs($this->manager)->getJson('/api/manager/stats/top-students?term_id=999999')->assertUnprocessable();
    }
}
