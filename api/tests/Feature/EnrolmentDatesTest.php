<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\Notice;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\Enrolments;
use App\Support\Enrolment\RoleChanges;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Enrolments between dates, deactivated students and the warning before a
 * class edit removes dates. The term runs in January 2027; the Lindy hop
 * class is on Tuesdays at 19:00 in Madrid (18:00 UTC): the 5th, 12th, 19th
 * (a holiday) and 26th.
 */
class EnrolmentDatesTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $lola;

    private Term $winter;

    private DanceClass $lindy;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->lola = User::factory()->create(['name' => 'Lola']);

        $lindy = Discipline::query()->create(['name' => 'Lindy hop', 'partnered' => true]);
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        Holiday::query()->create(['name' => 'Fiesta', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19']);
        $this->lindy = $this->makeClass();
        app(SessionScheduler::class)->syncAll();

        $this->actingAs($this->manager);
    }

    private function postEnrolment(User $student, array $extra = [], string $role = 'follower')
    {
        return $this->postJson('/api/manager/enrolments', $extra + [
            'user_id' => $student->id, 'dance_class_id' => $this->lindy->id,
            'term_id' => $this->winter->id, 'role' => $role,
        ]);
    }

    /** The students expected at a session, as name => role. */
    private function roster(string $date): array
    {
        $this->actingAs($this->manager);

        return collect($this->getJson('/api/manager/sessions/'.$this->sessionOn($date)->id)->assertOk()->json('data.students'))
            ->pluck('role', 'name')->all();
    }

    public function test_enrolling_before_the_term_starts_covers_the_whole_term(): void
    {
        $this->postEnrolment($this->lola)->assertCreated()
            ->assertJsonPath('data.starts_on', null)
            ->assertJsonPath('data.ends_on', null);
    }

    public function test_someone_added_mid_term_only_counts_from_the_next_class(): void
    {
        CarbonImmutable::setTestNow('2027-01-12 18:30:00'); // during Tuesday's class
        $this->postEnrolment($this->lola)->assertCreated()->assertJsonPath('data.starts_on', '2027-01-13');

        $this->assertSame([], $this->roster('2027-01-12'));
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-26'));

        $this->actingAs($this->lola);
        $dates = array_column($this->getJson('/api/student/sessions?from=2027-01-04&to=2027-01-31')->json('data'), 'date');
        $this->assertSame(['2027-01-19', '2027-01-26'], $dates);
    }

    public function test_a_start_date_can_be_chosen_and_must_be_inside_the_term(): void
    {
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->postEnrolment($this->lola, ['starts_on' => '2027-01-04'])->assertCreated()->assertJsonPath('data.starts_on', null);
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-05'));

        $this->postEnrolment(User::factory()->create(), ['starts_on' => '2027-02-02'])->assertJsonValidationErrors('starts_on');
        $this->postEnrolment(User::factory()->create(), ['starts_on' => '2027-01-20', 'ends_on' => '2027-01-10'])
            ->assertJsonValidationErrors('ends_on');
    }

    public function test_removing_mid_term_keeps_the_classes_already_held(): void
    {
        $id = $this->postEnrolment($this->lola)->json('data.id');

        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->deleteJson("/api/manager/enrolments/$id")->assertOk()
            ->assertJsonPath('ended', true)
            ->assertJsonPath('data.ends_on', '2027-01-12');

        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-12'));
        $this->assertSame([], $this->roster('2027-01-26'));

        // The overview counts who is in the class now.
        $counts = collect($this->getJson("/api/manager/terms/{$this->winter->id}/enrolments")->json('classes'))
            ->firstWhere('id', $this->lindy->id)['counts'];
        $this->assertSame(0, $counts['total']);

        // Removing the ended enrolment again asks first: it would take her past classes too.
        $this->deleteJson("/api/manager/enrolments/$id")->assertStatus(409)->assertJsonPath('confirm_required', true);
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-12'));
        $this->deleteJson("/api/manager/enrolments/$id?confirm=1")->assertNoContent();
        $this->assertSame([], $this->roster('2027-01-12'));
    }

    public function test_removing_someone_before_a_class_was_held_leaves_nothing_behind(): void
    {
        // The only date gone by was a holiday: she never had a class to keep, or to pay.
        Holiday::query()->create(['name' => 'Reyes', 'starts_on' => '2027-01-05', 'ends_on' => '2027-01-06']);
        app(SessionScheduler::class)->syncAll();
        $id = $this->postEnrolment($this->lola)->json('data.id');

        CarbonImmutable::setTestNow('2027-01-07 10:00:00');
        $this->deleteJson("/api/manager/enrolments/$id")->assertNoContent();
        $this->assertDatabaseMissing('enrolments', ['id' => $id]);
    }

    public function test_changing_role_mid_term_keeps_the_old_role_in_past_classes(): void
    {
        $id = $this->postEnrolment($this->lola)->json('data.id');

        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->putJson("/api/manager/enrolments/$id", ['role' => 'leader'])->assertOk()
            ->assertJsonPath('data.role', 'leader')
            ->assertJsonPath('data.starts_on', '2027-01-13');

        $this->assertSame('2027-01-12', Enrolment::query()->find($id)->ends_on->toDateString());
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-12'));
        $this->assertSame(['Lola' => 'leader'], $this->roster('2027-01-26'));

        $this->actingAs($this->lola);
        $roles = collect($this->getJson('/api/student/sessions?from=2027-01-04&to=2027-01-31')->json('data'))->pluck('my_role', 'date');
        $this->assertSame('follower', $roles['2027-01-12']);
        $this->assertSame('leader', $roles['2027-01-26']);
    }

    public function test_changing_role_and_back_before_the_next_class_leaves_one_enrolment(): void
    {
        $id = $this->postEnrolment($this->lola)->json('data.id');

        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $new = $this->putJson("/api/manager/enrolments/$id", ['role' => 'leader'])->json('data.id');
        $this->putJson("/api/manager/enrolments/$new", ['role' => 'both'])->assertJsonPath('data.id', $new);
        $this->assertSame(2, Enrolment::query()->count());

        // Two days later, still with no class held in the new role.
        CarbonImmutable::setTestNow('2027-01-15 10:00:00');
        $this->putJson("/api/manager/enrolments/$new", ['role' => 'follower'])->assertOk()
            ->assertJsonPath('data.id', $id)
            ->assertJsonPath('data.starts_on', null)
            ->assertJsonPath('data.ends_on', null);

        $this->assertSame(1, Enrolment::query()->count());
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-12'));
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-26'));
    }

    public function test_changing_role_back_keeps_a_last_day_set_for_later(): void
    {
        $id = $this->postEnrolment($this->lola, ['ends_on' => '2027-01-27'])->json('data.id');

        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $new = $this->putJson("/api/manager/enrolments/$id", ['role' => 'leader'])->json('data.id');
        $this->putJson("/api/manager/enrolments/$new", ['role' => 'follower'])
            ->assertJsonPath('data.id', $id)
            ->assertJsonPath('data.ends_on', '2027-01-27');
    }

    public function test_changing_role_back_after_a_class_in_the_other_role_keeps_that_class(): void
    {
        $id = $this->postEnrolment($this->lola)->json('data.id');

        CarbonImmutable::setTestNow('2027-01-06 10:00:00');
        $new = $this->putJson("/api/manager/enrolments/$id", ['role' => 'leader'])->json('data.id');
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->putJson("/api/manager/enrolments/$new", ['role' => 'follower'])->assertOk();

        $this->assertSame(3, Enrolment::query()->count());
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-05'));
        $this->assertSame(['Lola' => 'leader'], $this->roster('2027-01-12'));
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-26'));
    }

    public function test_changing_role_does_not_join_an_enrolment_after_a_gap(): void
    {
        $this->postEnrolment($this->lola, ['ends_on' => '2027-01-10'])->assertCreated();
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $id = $this->postEnrolment($this->lola, ['starts_on' => '2027-01-20'], 'leader')->json('data.id');

        $this->putJson("/api/manager/enrolments/$id", ['role' => 'follower'])
            ->assertJsonPath('data.id', $id)
            ->assertJsonPath('data.starts_on', '2027-01-20');
        $this->assertSame(2, Enrolment::query()->count());
    }

    public function test_changing_role_before_any_class_just_changes_it(): void
    {
        $id = $this->postEnrolment($this->lola)->json('data.id');
        $this->putJson("/api/manager/enrolments/$id", ['role' => 'leader'])->assertJsonPath('data.id', $id);
        $this->assertSame(1, Enrolment::query()->count());
    }

    public function test_a_student_can_come_back_later_in_the_term_but_not_twice_at_once(): void
    {
        $this->postEnrolment($this->lola, ['ends_on' => '2027-01-10'])->assertCreated()->assertJsonPath('data.ends_on', '2027-01-10');
        $this->postEnrolment($this->lola, ['starts_on' => '2027-01-08'])->assertJsonValidationErrors('user_id');
        $this->postEnrolment($this->lola, ['starts_on' => '2027-01-20'])->assertCreated();

        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-05'));
        $this->assertSame([], $this->roster('2027-01-12'));
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-26'));
    }

    public function test_dates_can_be_corrected(): void
    {
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $id = $this->postEnrolment($this->lola)->json('data.id');

        $this->putJson("/api/manager/enrolments/$id", ['starts_on' => '2027-01-04', 'ends_on' => '2027-01-31'])
            ->assertOk()->assertJsonPath('data.starts_on', null)->assertJsonPath('data.ends_on', null);
        $this->putJson("/api/manager/enrolments/$id", ['ends_on' => '2027-03-01'])->assertJsonValidationErrors('ends_on');
    }

    public function test_renew_only_copies_students_still_in_the_class_at_the_end(): void
    {
        $spring = $this->makeTerm('Spring', '2027-02-01', '2027-02-28');
        $this->postEnrolment($this->lola, ['ends_on' => '2027-01-15'])->assertCreated();
        $this->postEnrolment(User::factory()->create(), [], 'leader')->assertCreated();

        $this->postJson("/api/manager/terms/{$spring->id}/renew", ['from_term_id' => $this->winter->id])
            ->assertJsonPath('created', 1);
        $this->assertSame('leader', Enrolment::query()->where('term_id', $spring->id)->sole()->role->value);
    }

    public function test_deactivated_students_stop_counting_from_their_next_class(): void
    {
        $spring = $this->makeTerm('Spring', '2027-02-01', '2027-02-28');
        app(SessionScheduler::class)->syncAll();
        $this->postEnrolment($this->lola)->assertCreated();
        $this->postEnrolment($this->lola, ['term_id' => $spring->id])->assertCreated();
        $claim = SpotClaim::query()->create([
            'user_id' => $this->lola->id, 'class_session_id' => $this->sessionOn('2027-01-26')->id,
            'role' => 'follower', 'claimed_at' => now(),
        ]);

        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->putJson("/api/manager/students/{$this->lola->id}", [
            'name' => 'Lola', 'email' => $this->lola->email, 'active' => false,
        ])->assertOk();

        $this->assertSame('2027-01-12', Enrolment::query()->where('term_id', $this->winter->id)->sole()->ends_on->toDateString());
        $this->assertFalse(Enrolment::query()->where('term_id', $spring->id)->exists());
        $this->assertNotNull($claim->refresh()->released_at);
        $this->assertSame(['Lola' => 'follower'], $this->roster('2027-01-12'));
        $this->assertSame([], $this->roster('2027-01-26'));

        $this->getJson('/api/manager/students')->assertJsonPath('data.0.enrolments_count', 0);
    }

    public function test_class_edit_warns_before_removing_dates_with_notices(): void
    {
        $this->postEnrolment($this->lola)->assertCreated();
        Absence::query()->create(['user_id' => $this->lola->id, 'class_session_id' => $this->sessionOn('2027-01-26')->id, 'noticed_at' => now()]);
        $input = $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'starts_at', 'duration_minutes']);

        // Only the time changes: every date and notice stays.
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['weekday' => 2, 'starts_at' => '20:00'] + $input)->assertOk();
        $this->assertSame(1, Absence::query()->count());

        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['weekday' => 3] + $input)
            ->assertStatus(409)
            ->assertJsonPath('confirm_required', true)
            ->assertJsonPath('impact', ['sessions' => 4, 'absences' => 1, 'spots' => 0, 'visitors' => 0, 'students' => 0, 'busy' => 0, 'changed' => 0]);
        $this->assertSame(2, $this->lindy->refresh()->weekday);

        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['weekday' => 3, 'confirm' => true] + $input)->assertOk();
        $this->assertSame(0, Absence::query()->count());
        $this->assertSame(3, $this->sessionOn('2027-01-27')->danceClass->weekday);
    }

    public function test_class_edit_without_notices_needs_no_confirmation(): void
    {
        $input = $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'starts_at', 'duration_minutes']);
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['weekday' => 4] + $input)->assertOk();
        $this->assertTrue(ClassSession::query()->where('date', '2027-01-07')->exists());
    }

    public function test_a_role_changed_from_what_was_read_a_while_ago_starts_from_what_is_saved(): void
    {
        $read = $this->enrol($this->lola, 'leader', null, $this->winter);
        // With a class held, the change is a new enrolment.
        CarbonImmutable::setTestNow('2027-01-11 10:00:00');
        $roles = app(RoleChanges::class);
        $roles->change(Enrolment::query()->findOrFail($read->id), 'follower');

        $this->assertSame('follower', $roles->change($read, 'follower')->role->value);
        $this->assertDatabaseCount('enrolments', 2);
        $this->assertDatabaseHas('enrolments', ['id' => $read->id, 'role' => 'leader']);
    }
}
