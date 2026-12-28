<?php

namespace Tests\Feature;

use App\Models\ClassLimit;
use App\Models\DanceClass;
use App\Models\Room;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;

/** How many students a class takes in a term, instead of what its room holds. The lindy class's room holds two. */
class ClassLimitsTest extends CouplesTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->lindy->update(['room_id' => Room::query()->create(['name' => 'Small', 'capacity' => 2])->id]);
        $this->actingAs($this->manager);
    }

    /** @param  array<int, int|null>  $limits  by class id */
    private function set(array $limits, ?Term $term = null)
    {
        return $this->actingAs($this->manager)->putJson('/api/manager/terms/'.($term ?? $this->term)->id, ['limits' => $this->rows($limits)]);
    }

    /** @param  array<int, int|null>  $limits */
    private function rows(array $limits): array
    {
        return array_map(fn (int $id, ?int $max) => ['dance_class_id' => $id, 'max_students' => $max], array_keys($limits), $limits);
    }

    private function create(string $name, string $from, string $to, array $more = []): Term
    {
        $id = $this->actingAs($this->manager)->postJson('/api/manager/terms', $more + ['name' => $name, 'starts_on' => $from, 'ends_on' => $to, 'period' => 'monthly'])
            ->assertCreated()->json('id');

        return Term::query()->findOrFail($id);
    }

    /** @return array<string, array{int|null, int|null}> the room's capacity and the class's own number, as the form shows them */
    private function form(?Term $term = null): array
    {
        return collect($this->actingAs($this->manager)->getJson('/api/manager/class-limits'.($term ? '?term_id='.$term->id : ''))->assertOk()->json('data'))
            ->mapWithKeys(fn (array $row) => [$row['class']['discipline']['name'] => [$row['capacity'], $row['max_students']]])->all();
    }

    private function capacity(DanceClass $class, ?Term $term = null): ?int
    {
        return collect($this->actingAs($this->manager)->getJson('/api/manager/terms/'.($term ?? $this->term)->id.'/enrolments')->assertOk()->json('classes'))
            ->firstWhere('id', $class->id)['capacity'];
    }

    public function test_a_term_has_its_own_number_for_a_class_or_the_rooms(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        $this->assertSame([2, null], [$this->capacity($this->lindy), $this->capacity($this->solo)]);

        $this->set([$this->lindy->id => 5, $this->solo->id => 1])->assertOk();
        $this->assertSame([5, 1], [$this->capacity($this->lindy), $this->capacity($this->solo)]);
        $this->assertSame(2, $this->capacity($this->lindy, $spring), 'only in that term');
        $this->assertSame(['Balboa' => [null, null], 'Lindy hop' => [2, 5], 'Solo jazz' => [null, 1]], $this->form($this->term));

        // What is not sent stays; empty goes back to the room's.
        $this->set([$this->lindy->id => null])->assertOk();
        $this->assertSame([2, 1], [$this->capacity($this->lindy), $this->capacity($this->solo)]);
        $this->putJson("/api/manager/terms/{$this->term->id}", ['name' => 'Cold'])->assertOk();
        $this->assertSame(1, $this->capacity($this->solo));
    }

    public function test_a_new_term_starts_with_the_numbers_of_the_one_before_unless_others_are_sent(): void
    {
        $this->set([$this->lindy->id => 5, $this->solo->id => 8])->assertOk();
        $this->assertSame([2, 5], $this->form()['Lindy hop']);

        $spring = $this->create('Spring', '2027-03-01', '2027-04-30');
        $this->assertSame([5, 8], [$this->capacity($this->lindy, $spring), $this->capacity($this->solo, $spring)]);

        $summer = $this->create('Summer', '2027-05-01', '2027-06-30', ['limits' => $this->rows([$this->lindy->id => null, $this->solo->id => 9])]);
        $this->assertSame([2, 9], [$this->capacity($this->lindy, $summer), $this->capacity($this->solo, $summer)]);
        $this->assertSame([2, null], $this->form()['Lindy hop'], 'the latest term');
        $this->assertSame([2, 5], $this->form($this->term)['Lindy hop']);
    }

    public function test_the_form_lists_the_classes_that_count_in_the_term(): void
    {
        $this->solo->update(['active' => false]);
        $this->assertArrayHasKey('Solo jazz', $this->form($this->term), 'it has dates there');
        $this->assertArrayNotHasKey('Solo jazz', $this->form());

        Term::query()->delete();
        $this->assertSame(['Balboa' => [null, null], 'Lindy hop' => [2, null]], $this->form(), 'a school without terms yet');
    }

    public function test_managers_enrol_past_the_limit(): void
    {
        $this->set([$this->lindy->id => 1])->assertOk();
        foreach ([[$this->ana, 'follower'], [$this->ben, 'leader'], [$this->eva, 'follower']] as [$student, $role]) {
            $this->postJson('/api/manager/enrolments', [
                'user_id' => $student->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => $role,
            ])->assertCreated();
        }
        $class = collect($this->getJson("/api/manager/terms/{$this->term->id}/enrolments")->json('classes'))->firstWhere('id', $this->lindy->id);
        $this->assertSame([1, 3], [$class['capacity'], $class['counts']['total']]);
    }

    public function test_the_waiting_list_counts_the_places_of_each_term(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->ben, 'leader');
        $this->enrol(User::factory()->create(), 'follower');
        $free = fn () => collect($this->actingAs($this->manager)->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->assertOk()->json('terms'))
            ->map(fn (array $t) => [$t['capacity'], $t['free']])->all();
        $full = fn () => array_column(array_column($this->actingAs($this->ana)->getJson('/api/student/waitlist')->assertOk()->json('full'), 'class'), 'id');
        $this->assertSame([[2, 0], [2, 0]], $free());
        $this->assertSame([$this->lindy->id], $full());

        $this->set([$this->lindy->id => 6])->assertOk();
        $this->set([$this->lindy->id => 4], $spring)->assertOk();
        $this->assertSame([[6, 4], [4, 2]], $free());
        $this->assertSame([], $full(), 'nothing to wait for any more');
    }

    public function test_numbers_that_make_no_sense_are_refused_and_nothing_else_is_saved(): void
    {
        foreach ([0, -1, 1001, 2.5, 'many'] as $max) {
            $this->putJson("/api/manager/terms/{$this->term->id}", ['name' => 'Changed', 'limits' => [['dance_class_id' => $this->lindy->id, 'max_students' => $max]]])
                ->assertUnprocessable()->assertJsonValidationErrors('limits.0.max_students');
        }
        $this->putJson("/api/manager/terms/{$this->term->id}", ['limits' => [['dance_class_id' => $this->lindy->id]]])->assertUnprocessable();
        $this->assertSame('Winter', $this->term->refresh()->name);
        $this->getJson('/api/manager/class-limits?term_id=999999')->assertUnprocessable();
    }

    public function test_they_wait_for_the_manager_to_accept_what_new_dates_take(): void
    {
        $this->enrol($this->ana, 'follower')->update(['starts_on' => '2027-02-20']);
        $change = ['ends_on' => '2027-02-15', 'limits' => $this->rows([$this->lindy->id => 7])];
        $this->putJson("/api/manager/terms/{$this->term->id}", $change)->assertConflict();
        $this->assertSame(0, ClassLimit::query()->count());
        $this->putJson("/api/manager/terms/{$this->term->id}", $change + ['confirm' => true])->assertOk();
        $this->assertSame(7, ClassLimit::query()->sole()->max_students);
    }

    public function test_a_class_or_term_that_goes_takes_its_numbers_with_it(): void
    {
        $spring = $this->create('Spring', '2027-03-01', '2027-04-30', ['limits' => $this->rows([$this->lindy->id => 7, $this->balboa->id => 7])]);
        $gone = $this->balboa->id;
        $this->deleteJson("/api/manager/classes/{$gone}?confirm=1");
        DanceClass::query()->whereKey($gone)->delete();
        // Another manager still had the form open.
        $this->set([$gone => 3, $this->lindy->id => 8], $spring)->assertOk();
        $this->assertSame([$this->lindy->id => 8], ClassLimit::query()->pluck('max_students', 'dance_class_id')->all());
        $this->deleteJson("/api/manager/terms/{$spring->id}")->assertNoContent();
        $this->assertSame(0, ClassLimit::query()->count());
    }

    public function test_only_managers_see_them(): void
    {
        $this->actingAs($this->ana)->getJson('/api/manager/class-limits')->assertForbidden();
    }

    public function test_the_capacity_is_that_of_the_room_the_class_has_in_the_term(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();
        $huge = Room::query()->create(['name' => 'Zz huge', 'capacity' => 30]);
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['room_id' => $huge->id, 'from' => '2027-03-01'])->assertOk();

        $this->assertSame([2, 30], [$this->capacity($this->lindy), $this->capacity($this->lindy, $spring)]);
        $this->assertSame([[2, null], [30, null], [30, null]], [$this->form($this->term)['Lindy hop'], $this->form($spring)['Lindy hop'], $this->form()['Lindy hop']]);
        $this->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->assertJsonPath('terms.0.capacity', 2)->assertJsonPath('terms.1.capacity', 30);
    }

    public function test_a_term_that_is_over_keeps_the_room_it_had(): void
    {
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $huge = Room::query()->create(['name' => 'Zz huge', 'capacity' => 30]);
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['room_id' => $huge->id])->assertOk();
        $this->assertSame(2, $this->capacity($this->lindy));
    }

    public function test_a_new_term_saves_what_its_form_shows(): void
    {
        $this->set([$this->lindy->id => 5, $this->solo->id => 8])->assertOk();
        $this->makeTerm('Summer', '2027-06-01', '2027-06-30');
        $this->solo->update(['active' => false]);
        // Those of the latest term, though this one goes before it.
        $this->assertSame([2, null], $this->form()['Lindy hop']);
        $spring = $this->create('Spring', '2027-03-01', '2027-04-30');
        $this->assertSame(0, ClassLimit::query()->where('term_id', $spring->id)->count());

        // Not those of a class that is closed.
        $this->set([$this->lindy->id => 6, $this->solo->id => 9], Term::query()->where('name', 'Summer')->sole())->assertOk();
        $autumn = $this->create('Autumn', '2027-09-01', '2027-10-31');
        $this->assertSame([$this->lindy->id => 6], ClassLimit::query()->where('term_id', $autumn->id)->pluck('max_students', 'dance_class_id')->all());
    }
}
