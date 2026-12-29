<?php

namespace Tests\Feature;

use App\Models\ClassLimit;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Room;
use App\Models\SessionVisitor;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Privacy\FormerStudents;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\ClassStats;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\Support\SomeoneElseFirst;
use Tests\TestCase;

/**
 * People who come to a single class. Today is Monday 2027-01-04; Lindy hop
 * is on Tuesdays at 19:00, in a room for two that Fay and Leo already fill.
 */
class VisitorsTest extends TestCase
{
    use MakesSchool, RefreshDatabase, SomeoneElseFirst;

    private User $manager;

    private User $teacher;

    private Term $winter;

    private DanceClass $lindy;

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['absence_notice_hours' => 48]);
        $this->manager = User::factory()->manager()->create();
        $this->teacher = User::factory()->teacher()->create(['teacher_scope' => 'assigned']);
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->winter->visitPrices()->create(['price' => 12]);
        $this->lindy = $this->makeClass();
        $this->lindy->teachers()->attach($this->teacher);
        Room::query()->update(['capacity' => 2]);
        app(SessionScheduler::class)->syncAll();
        $this->tuesday = $this->on($this->lindy, '2027-01-05');
        foreach (['Fay' => 'follower', 'Leo' => 'leader'] as $name => $role) {
            Enrolment::query()->create(['user_id' => User::factory()->create(['name' => $name])->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->winter->id, 'role' => $role]);
        }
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

    private function add(array $data = [], ?ClassSession $to = null, ?User $by = null)
    {
        $by ??= $this->manager;

        return $this->actingAs($by)->postJson("/api/{$by->role->value}/sessions/".($to ?? $this->tuesday)->id.'/visitors', $data + ['name' => 'Inês', 'role' => 'leader']);
    }

    public function test_a_visitor_counts_as_coming_that_day_only_over_the_places_of_the_room(): void
    {
        $this->add(['name' => ' Inês ', 'note' => 'From Lisbon'])->assertCreated();

        $detail = $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertOk()->json('data');
        $this->assertSame(['id' => SessionVisitor::query()->sole()->id, 'name' => 'Inês', 'role' => 'leader', 'note' => 'From Lisbon', 'mine' => true, 'price' => null], $detail['visitors'][0]);
        $this->assertSame([2, 1, 3, 2], [$detail['counts']['enrolled']['total'], $detail['counts']['visitors'], $detail['counts']['coming']['total'], $detail['limit']]);
        $this->getJson('/api/manager/sessions?from=2027-01-05&to=2027-01-12')
            ->assertJsonPath('data.0.counts.coming', 3)->assertJsonPath('data.0.counts.visitors', 1)
            ->assertJsonPath('data.1.counts.coming', 2)->assertJsonPath('data.1.counts.visitors', 0);
        // The class of every week has the same people as before.
        $this->getJson("/api/manager/terms/{$this->winter->id}/enrolments")->assertJsonPath('classes.0.counts.total', 2);
    }

    public function test_a_date_takes_what_its_class_does_in_the_term_and_never_more_than_another_room_holds(): void
    {
        $limit = fn (User $by) => $this->actingAs($by)->getJson("/api/{$by->role->value}/sessions/{$this->tuesday->id}")->assertOk()->json('data.limit');
        ClassLimit::query()->create(['term_id' => $this->winter->id, 'dance_class_id' => $this->tuesday->dance_class_id, 'max_students' => 12]);
        $this->assertSame([12, 12], [$limit($this->manager), $limit($this->teacher)], 'more than its own room holds');

        foreach ([['Large', 30, 12], ['Tiny', 8, 8], ['Open air', null, 12]] as [$name, $capacity, $expected]) {
            $room = Room::query()->create(['name' => $name, 'capacity' => $capacity])->id;
            $this->tuesday->update(['room_id' => $room, 'own_room_id' => $room]);
            $this->assertSame($expected, $limit($this->manager), $name);
        }

        // The class itself moves to a small room later on: its own number still says it.
        $this->tuesday->update(['room_id' => Room::query()->where('name', 'Tiny')->sole()->id, 'own_room_id' => null]);
        $this->assertSame(12, $limit($this->manager));
    }

    public function test_the_role_of_a_visitor_opens_a_spot_and_another_one_fills_it(): void
    {
        $this->add()->assertCreated();
        $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertJsonPath('data.open_spots', ['role' => 'follower', 'count' => 1]);
        $this->add(['name' => 'Ana', 'role' => 'both'])->assertCreated();
        $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertJsonPath('data.counts.missing', null)->assertJsonPath('data.open_spots', null);
    }

    public function test_a_class_danced_in_pairs_needs_a_role_and_a_solo_one_has_none(): void
    {
        $this->add(['role' => null])->assertJsonValidationErrors('role');
        $this->add(['name' => ''])->assertJsonValidationErrors('name');
        $solo = $this->makeClass('Solo jazz', 'Open', weekday: 3, partnered: false);
        app(SessionScheduler::class)->syncAll();
        $this->add([], $this->on($solo, '2027-01-06'))->assertCreated();
        $this->assertNull(SessionVisitor::query()->sole()->role);
    }

    public function test_the_same_name_is_not_added_twice_even_by_two_people_at_once(): void
    {
        $this->someoneElseFirst('class_sessions', fn () => $this->tuesday->visitors()->create(['name' => 'inês', 'role' => 'leader']));
        $this->add()->assertJsonValidationErrors(['name' => "Inês is already on this class's list of visitors."]);
        // Another week they are welcome again.
        $this->add([], $this->on($this->lindy, '2027-01-12'))->assertCreated();
    }

    public function test_the_spaces_of_a_name_make_no_other_person(): void
    {
        $this->add(['name' => 'Rui  Costa'])->assertCreated();
        $this->assertSame('Rui Costa', SessionVisitor::query()->sole()->name);
        $this->add(['name' => 'rui   costa'])->assertJsonValidationErrors('name');
        // One written down with two spaces before they were tidied.
        $this->tuesday->visitors()->create(['name' => 'Eva  Paz', 'role' => 'follower']);
        $this->add(['name' => 'Eva Paz'])->assertJsonValidationErrors('name');
        $this->assertSame(2, SessionVisitor::query()->count());
    }

    public function test_the_name_of_a_student_of_the_class_is_asked_about_and_never_refused(): void
    {
        $asked = ['message' => 'This class already has a student called Fay. Is this somebody else with the same name?', 'confirm_required' => true];
        foreach ([$this->manager, $this->teacher] as $i => $by) {
            $this->add(['name' => ' fay '], by: $by)->assertStatus(409)->assertExactJson($asked);
            $this->assertSame($i, SessionVisitor::query()->count());
            $this->add(['name' => 'Fay', 'confirm' => true], $i ? $this->on($this->lindy, '2027-01-12') : null, $by)->assertCreated();
        }

        // Someone covering a spot, or on a pause that day, is on the list too.
        $cover = User::factory()->create(['name' => 'Gil']);
        SpotClaim::query()->create(['user_id' => $cover->id, 'class_session_id' => $this->on($this->lindy, '2027-01-12')->id, 'role' => 'leader', 'claimed_at' => now()]);
        User::query()->where('name', 'Leo')->sole()->pauses()->create(['starts_on' => '2027-01-11', 'ends_on' => '2027-01-17']);
        foreach (['Gil', 'Leo'] as $name) {
            $this->add(['name' => $name], $this->on($this->lindy, '2027-01-12'))->assertStatus(409);
        }
        // Gil only comes that day.
        $this->add(['name' => 'Gil'], $this->on($this->lindy, '2027-01-19'))->assertCreated();
    }

    public function test_nobody_is_added_to_a_cancelled_class_but_they_are_after_it_was_held(): void
    {
        $this->tuesday->update(['status' => 'cancelled']);
        $this->add()->assertUnprocessable()->assertJsonPath('message', 'This class is cancelled. Undo the cancellation to add someone.');
        $this->add(['name' => 'Fay'])->assertUnprocessable();
        $this->tuesday->update(['status' => 'scheduled']);
        CarbonImmutable::setTestNow('2027-01-06 10:00:00');
        $attendance = fn () => app(ClassStats::class)->of($this->lindy, $this->winter);
        $before = $attendance();
        $this->add()->assertCreated();
        $after = $attendance();
        $this->assertSame([0, 1], [$before['sessions'][0]['visitors'], $after['sessions'][0]['visitors']]);
        $this->assertSame(3, $after['sessions'][0]['coming']);
        // Attendance is of those enrolled.
        $this->assertSame($before['totals']['attendance'], $after['totals']['attendance']);
        $this->assertSame(2, $after['sessions'][0]['expected']);
    }

    public function test_a_teacher_adds_whoever_turns_up_and_takes_back_only_their_own(): void
    {
        $this->add(['name' => 'Ana', 'role' => 'follower'])->assertCreated();
        $theirs = $this->add([], by: $this->teacher)->assertCreated()->json('data.id');
        $this->getJson("/api/teacher/sessions/{$this->tuesday->id}")
            ->assertJsonPath('data.visitors.0.mine', false)->assertJsonPath('data.visitors.1.mine', true)->assertJsonPath('data.counts.visitors', 2);
        $this->deleteJson('/api/teacher/visitors/'.SessionVisitor::query()->where('name', 'Ana')->value('id'))
            ->assertUnprocessable()->assertJsonPath('message', 'Only the school or whoever added this visitor can remove them.');
        $this->deleteJson("/api/teacher/visitors/{$theirs}")->assertNoContent();
        $this->assertSame(['Ana'], SessionVisitor::query()->pluck('name')->all());

        // Not on a date they don't see.
        $other = $this->makeClass('Tango', weekday: 3);
        app(SessionScheduler::class)->syncAll();
        $this->add([], $this->on($other, '2027-01-06'), $this->teacher)->assertNotFound();
        $elsewhere = $this->on($other, '2027-01-06')->visitors()->create(['name' => 'Eve', 'role' => 'leader', 'added_by' => $this->teacher->id]);
        $this->actingAs($this->teacher)->deleteJson("/api/teacher/visitors/{$elsewhere->id}")->assertNotFound();
    }

    public function test_a_manager_removes_any_and_students_none(): void
    {
        $id = $this->add([], by: $this->teacher)->json('data.id');
        $this->actingAs(User::query()->where('name', 'Leo')->sole())->deleteJson("/api/manager/visitors/{$id}")->assertForbidden();
        $this->actingAs($this->manager)->deleteJson("/api/manager/visitors/{$id}")->assertNoContent();
        $this->assertSame(0, SessionVisitor::query()->count());
    }

    public function test_deleting_the_class_says_that_its_visitors_go_too(): void
    {
        Enrolment::query()->delete();
        $this->add()->assertCreated();
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}")->assertConflict()
            ->assertJsonPath('message', "Deleting this class also removes: 4 dates, 1 visitor.\n\nThe app can't write to visitors. Tell them yourself: Inês (Tuesday 5 January).")->assertJsonPath('impact.visitors', 1);
        $this->assertSame(1, SessionVisitor::query()->count());
    }

    public function test_their_names_go_after_the_years_the_school_chose(): void
    {
        $this->add(['note' => 'From Lisbon'])->assertCreated();
        $this->travelTo('2029-01-04 10:00:00');
        $forget = fn () => app(FormerStudents::class)->eraseDue();
        $forget();
        $this->assertSame('Inês', SessionVisitor::query()->sole()->name);
        Setting::query()->sole()->update(['erase_former_after_years' => 2]);
        $forget();
        $this->assertSame('Inês', SessionVisitor::query()->sole()->name);
        $this->travelTo('2029-01-06 10:00:00');
        $forget();
        $this->assertSame(['Deleted person', null], array_values(SessionVisitor::query()->sole()->only(['name', 'note'])));
    }
}
