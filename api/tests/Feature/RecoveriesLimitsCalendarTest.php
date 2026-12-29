<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Room;
use App\Models\Setting;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Password;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Recoveries marked as used (by managers) and their expiry, the school's absence limit per term and the
 * calendar link. Today is Monday 2027-01-04; Lola dances Lindy hop on
 * Tuesdays at 19:00 Madrid (18:00 UTC), the 5th, 12th, 19th and 26th.
 */
class RecoveriesLimitsCalendarTest extends TestCase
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
        $this->makeSchool(['school_name' => 'Swing; Lab']);
        $this->manager = User::factory()->manager()->create();
        $this->lola = User::factory()->create(['name' => 'Lola']);

        $lindy = Discipline::query()->create(['name' => 'Lindy hop', 'partnered' => true]);
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->lindy = $this->makeClass();
        app(SessionScheduler::class)->syncAll();
        Enrolment::query()->create(['user_id' => $this->lola->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->winter->id, 'role' => 'follower']);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function sessionOn(string $date): ClassSession
    {
        return ClassSession::query()->where('date', $date)->sole();
    }

    private function report(string $date)
    {
        return $this->actingAs($this->lola)->postJson('/api/student/sessions/'.$this->sessionOn($date)->id.'/absence');
    }

    public function test_only_a_manager_marks_a_recovery_as_used_and_can_undo_it(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();
        $this->getJson('/api/student/absences')
            ->assertJsonPath('recoveries', 2)
            ->assertJsonPath('recoveries_earned', 2)
            ->assertJsonPath('recoveries_used', 0)
            ->assertJsonPath('recovery_days', null)
            ->assertJsonPath('available_recoveries.0.expires_on', null)
            ->assertJsonPath('available_recoveries.0.class', 'Lindy hop Beginners');

        // Students can no longer mark them themselves.
        $this->postJson('/api/student/recoveries', ['used_on' => '2027-01-08'])->assertNotFound();

        $this->actingAs($this->manager);
        $res = $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-08', 'note' => 'Thursday class'])
            ->assertCreated()
            ->assertJsonPath('recoveries', 1)
            ->assertJsonPath('recovery_uses.0.note', 'Thursday class');
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-09'])->assertCreated()->assertJsonPath('recoveries', 0);
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-10'])->assertStatus(422);
        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('recoveries_used', 2)->assertJsonPath('recovery_uses.1.note', 'Thursday class');

        $id = $res->json('recovery_uses.0.id');
        $this->actingAs($this->lola)->deleteJson("/api/student/recoveries/$id")->assertNotFound();
        $this->actingAs($this->manager)->deleteJson("/api/manager/recoveries/$id")->assertOk()->assertJsonPath('recoveries', 1);
    }

    public function test_recoveries_expire_after_the_days_the_school_sets(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'recovery_days' => 14,
        ])->assertOk()->assertJsonPath('recovery_days', 14);
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();

        $this->getJson('/api/student/absences')
            ->assertJsonPath('recovery_days', 14)
            ->assertJsonPath('available_recoveries.0.expires_on', '2027-01-19')
            ->assertJsonPath('available_recoveries.0.expires_soon', false)
            ->assertJsonPath('available_recoveries.1.expires_on', '2027-01-26');

        // A use on the 20th can only take the recovery from the 12th.
        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-20'])->assertCreated();

        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
        $this->actingAs($this->lola)->getJson('/api/student/absences')
            ->assertJsonPath('recoveries', 1)
            ->assertJsonPath('available_recoveries.0.date', '2027-01-05')
            ->assertJsonPath('available_recoveries.0.expires_soon', true);

        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->getJson('/api/student/absences')
            ->assertJsonPath('recoveries', 0)
            ->assertJsonPath('recoveries_expired', 1)
            ->assertJsonPath('available_recoveries', []);

        $this->actingAs($this->manager);
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-21'])->assertStatus(422);
        // Recorded late, but it was used on the 19th, while still valid.
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-19'])
            ->assertCreated()
            ->assertJsonPath('recoveries_expired', 0)
            ->assertJsonPath('recoveries_used', 2);

        // Turning the rule off brings nothing back that was used, and nothing is lost.
        $this->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'recovery_days' => null,
        ])->assertJsonPath('recovery_days', null);
        $this->getJson("/api/manager/students/{$this->lola->id}/absences")->assertJsonPath('recoveries', 0)->assertJsonPath('recoveries_expired', 0);
    }

    public function test_uses_recorded_before_the_rule_still_count(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-31'])->assertCreated();
        Setting::current()->update(['recovery_days' => 7]);
        $this->getJson("/api/manager/students/{$this->lola->id}/absences")
            ->assertJsonPath('recoveries', 0)
            ->assertJsonPath('recoveries_used', 1)
            ->assertJsonPath('recoveries_expired', 0);
    }

    public function test_a_limit_of_one_absence_reads_well(): void
    {
        Setting::current()->update(['max_absences_per_term' => 1]);
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertStatus(422)->assertJsonPath('message', 'You have used the one absence the school allows this term. Please contact the school.');
    }

    public function test_the_school_can_limit_absences_per_term(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'max_absences_per_term' => 2,
        ])->assertOk()->assertJsonPath('max_absences_per_term', 2);

        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();
        $this->report('2027-01-26')->assertStatus(422)->assertJsonPath('message', 'You have reached the school\'s limit of 2 absences this term. Please contact the school.');

        $this->getJson('/api/student/absences')->assertJsonPath('absence_limit', ['max' => 2, 'used' => 2, 'term_id' => $this->winter->id, 'term' => 'Winter']);
        $this->getJson('/api/student/sessions?from=2027-01-04&to=2027-01-31')
            ->assertJsonPath('absence_limit.max', 2)
            ->assertJsonPath('absence_limit.used.'.$this->winter->id, 2)
            ->assertJsonPath('data.0.limit_reached', false) // already reported
            ->assertJsonPath('data.2.date', '2027-01-19')
            ->assertJsonPath('data.2.limit_reached', true)
            ->assertJsonPath('data.2.can_report', false);

        // A manager can still record one.
        $this->actingAs($this->manager)
            ->postJson('/api/manager/sessions/'.$this->sessionOn('2027-01-26')->id.'/absences', ['user_id' => $this->lola->id])
            ->assertCreated();

        // Empty means no limit again.
        $this->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'max_absences_per_term' => null,
        ])->assertJsonPath('max_absences_per_term', null);
        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('absence_limit', null);
    }

    public function test_the_calendar_link_serves_the_students_classes(): void
    {
        Absence::query()->create(['user_id' => $this->lola->id, 'class_session_id' => $this->sessionOn('2027-01-12')->id, 'noticed_at' => now()]);
        $this->sessionOn('2027-01-19')->update(['status' => SessionStatus::Cancelled]);

        $url = $this->actingAs($this->lola)->getJson('/api/student/calendar-link')->assertOk()->json('url');
        $this->assertSame($url, $this->getJson('/api/student/calendar-link')->json('url'), 'The same link every time.');
        $path = parse_url($url, PHP_URL_PATH);

        $this->app['auth']->forgetGuards();
        $ics = $this->get($path)->assertOk()->assertHeader('Content-Type', 'text/calendar; charset=utf-8')->getContent();
        $this->assertStringContainsString("BEGIN:VCALENDAR\r\n", $ics);
        $this->assertSame(4, substr_count($ics, 'BEGIN:VEVENT'));
        $this->assertStringContainsString('DTSTART:20270105T180000Z', $ics);
        // The absence shows only as tentative: a leaked link does not tell when she skipped.
        $this->assertStringNotContainsString('absence', $ics);
        $this->assertSame(1, substr_count($ics, 'STATUS:TENTATIVE'));
        $this->assertSame(hash('sha256', basename($path, '.ics')), $this->lola->fresh()->getRawOriginal('calendar_token'), 'Only its hash is looked up.');
        $this->assertStringContainsString("SUMMARY:Cancelled: Lindy hop Beginners\r\n", $ics);
        $this->assertSame(1, substr_count($ics, 'STATUS:CANCELLED'));
        $this->assertStringContainsString('X-WR-CALNAME:Swing\; Lab', $ics);
    }

    public function test_resetting_the_link_stops_the_old_one(): void
    {
        $old = parse_url($this->actingAs($this->lola)->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $new = parse_url($this->postJson('/api/student/calendar-link/reset')->json('url'), PHP_URL_PATH);
        $this->assertNotSame($old, $new);

        $this->get($old)->assertNotFound();
        $this->get($new)->assertOk();
        $this->get('/api/calendar/short.ics')->assertNotFound();

        $this->lola->update(['active' => false]);
        $this->get($new)->assertNotFound();
        $this->lola->update(['active' => true]);
        $this->get($new)->assertNotFound();
    }

    public function test_a_password_reset_stops_the_link(): void
    {
        $url = parse_url($this->actingAs($this->lola)->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $token = Password::createToken($this->lola);
        $this->postJson('/api/auth/reset-password', [
            'token' => $token, 'email' => $this->lola->email, 'password' => 'New-password-1', 'password_confirmation' => 'New-password-1',
        ])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->get($url)->assertNotFound();
    }

    private function useOn(string $day)
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => $day]);
    }

    public function test_a_use_recorded_late_cannot_take_the_recovery_of_one_already_recorded(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->useOn('2027-01-15')->assertCreated()->assertJsonPath('recoveries', 0);

        // The only one is taken, whatever the day of the new use.
        $this->useOn('2027-01-16')->assertStatus(422);
        $this->useOn('2027-01-14')->assertStatus(422);
        $this->assertSame(1, $this->lola->recoveryUses()->count());

        // With a second one there is room for it.
        $this->report('2027-01-12')->assertCreated();
        $this->useOn('2027-01-14')->assertCreated()->assertJsonPath('recoveries', 0);
    }

    public function test_a_late_use_does_not_leave_a_recorded_one_with_an_expired_recovery(): void
    {
        Setting::query()->first()->update(['recovery_days' => 7]);
        $this->report('2027-01-05')->assertCreated(); // until the 12th
        $this->report('2027-01-12')->assertCreated(); // until the 19th
        $this->useOn('2027-01-10')->assertCreated();
        $this->useOn('2027-01-12')->assertCreated();
        $this->useOn('2027-01-11')->assertStatus(422);
    }

    public function test_a_later_pause_takes_the_recoveries_and_the_allowance_of_its_dates(): void
    {
        Setting::query()->first()->update(['max_absences_per_term' => 3]);
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();
        StudentPause::query()->create(['user_id' => $this->lola->id, 'starts_on' => '2027-01-10', 'ends_on' => '2027-01-20']);

        $this->getJson('/api/student/absences')->assertJsonPath('recoveries_earned', 1)->assertJsonPath('available_recoveries.0.date', '2027-01-05');
        $this->actingAs($this->manager)->getJson('/api/manager/students')->assertJsonPath('data.0.absences_count', 1);
        $this->assertSame(1, app(Absences::class)->countInTerm($this->lola, $this->winter->id));
    }

    public function test_notices_for_dates_after_leaving_the_class_do_not_count(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-19')->assertCreated();
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->actingAs($this->manager)->deleteJson('/api/manager/enrolments/'.Enrolment::query()->sole()->id)->assertSuccessful();

        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('recoveries_earned', 1);
        $this->actingAs($this->manager)->getJson('/api/manager/students')->assertJsonPath('data.0.absences_count', 1);
        $this->assertSame(1, app(Absences::class)->countInTerm($this->lola, $this->winter->id));
    }
}
