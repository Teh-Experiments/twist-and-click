<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Absence notices and the deadline rule, the dashboard counts and the session roster.
 * Today is Monday 2027-01-04. The Lindy class is on Tuesdays at 19:00 Madrid time,
 * which is 18:00 UTC in winter, so with 4 notice hours the deadline is 14:00 UTC.
 */
class AbsenceTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $lola;

    private Term $winter;

    private DanceClass $lindy;

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->manager = User::factory()->manager()->create();
        $this->lola = User::factory()->create(['name' => 'Lola']);

        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        Holiday::query()->create(['name' => 'Fiesta', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19']);
        $this->lindy = $this->makeClass();
        app(SessionScheduler::class)->syncAll();
        $this->tuesday = $this->sessionOn('2027-01-05');

        $this->enrol($this->lola, 'follower');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function sessionOn(string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('date', $date)->firstOrFail();
    }

    private function enrol(User $student, ?string $role): void
    {
        Enrolment::query()->create(['user_id' => $student->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->winter->id, 'role' => $role]);
    }

    private function report(?ClassSession $session = null)
    {
        return $this->actingAs($this->lola)->postJson('/api/student/sessions/'.($session ?? $this->tuesday)->id.'/absence');
    }

    public function test_students_list_counts_absences_in_the_current_term(): void
    {
        $this->report()->assertCreated();
        $other = $this->makeTerm('Spring', '2027-02-01', '2027-02-28');
        $later = ClassSession::query()->create([
            'dance_class_id' => $this->lindy->id, 'term_id' => $other->id, 'date' => '2027-02-02',
            'starts_at' => '2027-02-02 18:00:00', 'ends_at' => '2027-02-02 19:00:00',
        ]);
        Absence::query()->create(['user_id' => $this->lola->id, 'class_session_id' => $later->id, 'noticed_at' => now()]);

        $this->actingAs($this->manager)->getJson('/api/manager/students')
            ->assertJsonPath('data.0.name', 'Lola')
            ->assertJsonPath('data.0.enrolments_count', 1)
            ->assertJsonPath('data.0.absences_count', 1);
    }

    public function test_notice_before_the_deadline_is_in_time_and_earns_a_recovery(): void
    {
        $this->assertSame('2027-01-05T18:00:00Z', $this->tuesday->starts_at->toIso8601ZuluString());

        CarbonImmutable::setTestNow('2027-01-05 13:59:00');
        $this->report()->assertCreated()->assertJsonPath('data.late', false)->assertJsonPath('data.can_withdraw', true);

        $this->getJson('/api/student/absences')
            ->assertOk()
            ->assertJsonPath('recoveries', 1)
            ->assertJsonPath('notice_hours', 4)
            ->assertJsonPath('data.0.session.date', '2027-01-05');

        $this->getJson('/api/student/sessions?from=2027-01-05&to=2027-01-12')
            ->assertJsonPath('data.0.absence.late', false)
            ->assertJsonPath('data.0.deadline', '2027-01-05T14:00:00Z')
            ->assertJsonPath('data.0.can_withdraw', true)
            ->assertJsonPath('data.1.absence', null);
    }

    public function test_notice_after_the_deadline_is_late_and_cannot_be_withdrawn(): void
    {
        CarbonImmutable::setTestNow('2027-01-05 14:00:00');
        $this->report()->assertCreated()->assertJsonPath('data.late', true)->assertJsonPath('data.can_withdraw', false);

        $this->deleteJson("/api/student/sessions/{$this->tuesday->id}/absence")
            ->assertStatus(422)
            ->assertJsonPath('message', __('absences.too_late_to_withdraw'));
        $this->getJson('/api/student/absences')->assertJsonPath('recoveries', 0);
    }

    public function test_student_can_withdraw_until_the_deadline(): void
    {
        $this->report()->assertCreated();
        $this->deleteJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertNoContent();
        $this->assertSame(0, Absence::query()->count());
        $this->deleteJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertNotFound();
    }

    public function test_started_cancelled_duplicate_and_foreign_sessions_are_refused(): void
    {
        $this->report()->assertCreated();
        $this->report()->assertStatus(422)->assertJsonPath('message', __('absences.already'));

        // The holiday cancelled the session of the 19th.
        $this->report($this->sessionOn('2027-01-19'))->assertStatus(422)->assertJsonPath('message', __('absences.cancelled'));

        $other = User::factory()->create();
        $this->actingAs($other)->postJson("/api/student/sessions/{$this->tuesday->id}/absence")
            ->assertStatus(422)->assertJsonPath('message', __('absences.not_enrolled'));

        CarbonImmutable::setTestNow('2027-01-12 18:00:00');
        $this->report($this->sessionOn('2027-01-12'))->assertStatus(422)->assertJsonPath('message', __('absences.started'));

        // A manager can still write it down afterwards; it counts as late.
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$this->sessionOn('2027-01-12')->id}/absences", ['user_id' => $this->lola->id])
            ->assertCreated()->assertJsonPath('data.late', true)->assertJsonPath('data.by_manager', true);
    }

    public function test_changing_the_notice_hours_only_affects_new_notices(): void
    {
        CarbonImmutable::setTestNow('2027-01-05 13:00:00');
        $this->report()->assertCreated()->assertJsonPath('data.late', false);

        $this->actingAs($this->manager)->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'absence_notice_hours' => 6,
        ])->assertOk()->assertJsonPath('absence_notice_hours', 6);

        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('recoveries', 1)->assertJsonPath('data.0.late', false);

        // Next week's deadline is now 12:00 UTC.
        CarbonImmutable::setTestNow('2027-01-12 12:30:00');
        $this->report($this->sessionOn('2027-01-12'))->assertCreated()->assertJsonPath('data.late', true);
    }

    public function test_a_school_that_never_set_the_notice_hours_has_four(): void
    {
        Setting::query()->delete();
        Setting::forget();
        $this->assertSame(4, app(Absences::class)->noticeHours());

        $this->makeSchool();
        $this->assertSame(4, Setting::query()->sole()->absence_notice_hours);
    }

    public function test_notice_hours_must_be_between_2_and_24(): void
    {
        $base = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en'];
        $this->actingAs($this->manager);
        $this->putJson('/api/manager/settings', $base + ['absence_notice_hours' => 1])->assertJsonValidationErrors('absence_notice_hours');
        $this->putJson('/api/manager/settings', $base + ['absence_notice_hours' => 25])->assertJsonValidationErrors('absence_notice_hours');
        $this->putJson('/api/manager/settings', $base + ['absence_notice_hours' => 24])->assertOk();
    }

    public function test_dashboard_counts_who_is_coming_and_the_missing_role(): void
    {
        // Followers: Lola, Bea. Leaders: Ana, Eva. Both: Dani.
        $bea = User::factory()->create(['name' => 'Bea']);
        $ana = User::factory()->create(['name' => 'Ana']);
        $eva = User::factory()->create(['name' => 'Eva']);
        $dani = User::factory()->create(['name' => 'Dani']);
        $this->enrol($bea, 'follower');
        $this->enrol($ana, 'leader');
        $this->enrol($eva, 'leader');
        $this->enrol($dani, 'both');

        $this->report()->assertCreated();
        $this->actingAs($bea)->postJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertCreated();

        $res = $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertOk()->assertJsonPath('today', '2027-01-04');
        $this->assertCount(1, $res->json('data'), 'Only the sessions in the next 7 days.');
        $counts = $res->json('data.0.counts');
        $this->assertSame(['leader' => 2, 'follower' => 2, 'both' => 1, 'total' => 5], $counts['enrolled']);
        $this->assertSame(['leader' => 0, 'follower' => 2, 'both' => 0, 'total' => 2, 'late' => 0], $counts['absent']);
        $this->assertSame(['leader' => 2, 'follower' => 0, 'both' => 1, 'total' => 3], $counts['coming']);
        // Two leaders and no followers; Dani can follow, so one follower is still missing.
        $this->assertSame(['role' => 'follower', 'count' => 1], $counts['missing']);

        // Things beyond the sessions that need the manager. Tests send email to an array, so email counts as not set up.
        $eva->forceFill(['invited_at' => now()])->save();
        $this->getJson('/api/manager/dashboard')
            ->assertJsonPath('attention', ['pending_invitations' => 1, 'mail_configured' => false, 'partner_requests' => 0, 'teachers_away' => [], 'waitlist' => [], 'term_change' => null]);
    }

    public function test_session_roster_lists_students_by_role_with_their_notices(): void
    {
        $this->enrol(User::factory()->create(['name' => 'Zoe']), 'leader');
        $this->enrol(User::factory()->create(['name' => 'Bob']), 'both');
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        $this->report()->assertCreated();

        $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->tuesday->id}")
            ->assertOk()
            ->assertJsonPath('data.deadline', '2027-01-05T14:00:00Z')
            ->assertJsonPath('data.students.*.name', ['Zoe', 'Lola', 'Bob'])
            ->assertJsonPath('data.students.1.absence.late', true)
            ->assertJsonPath('data.students.0.absence', null)
            ->assertJsonPath('data.counts.missing', null);

        // The manager can remove a notice at any time.
        $id = Absence::query()->value('id');
        $this->deleteJson("/api/manager/absences/{$id}")->assertNoContent();
        $this->getJson("/api/manager/students/{$this->lola->id}/absences")->assertOk()->assertJsonPath('recoveries', 0)->assertJsonCount(0, 'data');
    }

    public function test_students_cannot_use_manager_absence_routes(): void
    {
        $this->actingAs($this->lola)->getJson('/api/manager/dashboard')->assertForbidden();
        $this->actingAs($this->lola)->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertForbidden();
    }

    public function test_a_class_cancelled_after_the_notice_earns_no_recovery_and_uses_no_allowance(): void
    {
        Setting::current()->update(['max_absences_per_term' => 1]);
        $this->report()->assertCreated();
        $this->tuesday->update(['status' => SessionStatus::Cancelled]);

        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('recoveries', 0);
        $this->report($this->sessionOn('2027-01-12'))->assertCreated();
    }

    public function test_a_student_cannot_remove_an_absence_the_school_recorded(): void
    {
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$this->tuesday->id}/absences", ['user_id' => $this->lola->id])
            ->assertCreated();

        $this->actingAs($this->lola)->deleteJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertNotFound();
        $this->assertSame(1, Absence::query()->count());
    }

    public function test_a_student_cannot_withdraw_the_notice_of_another(): void
    {
        $this->report()->assertCreated();
        $bea = User::factory()->create(['name' => 'Bea']);
        $this->enrol($bea, 'leader');

        $this->actingAs($bea)->deleteJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertNotFound();
        $this->assertSame(1, Absence::query()->where('user_id', $this->lola->id)->count());
    }
}
