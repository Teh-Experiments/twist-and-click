<?php

namespace Tests\Feature;

use App\Mail\SessionCancelled;
use App\Mail\SpotOpened;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\SpotAlert;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Mail\Outbox;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Cancellation and open spot emails. Today is Monday 2027-01-04. Lindy hop
 * Intermediate runs on Tuesdays at 19:00 Madrid (18:00 UTC) with 3 followers
 * and 1 leader, so after the deadline (14:00 UTC) two leader spots open.
 * Ana and Bea dance Advanced on Wednesdays, as leaders.
 */
class NotificationsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $ana;

    private User $bea;

    private Term $winter;

    private DanceClass $target;

    private DanceClass $advanced;

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        Mail::fake();
        // A real-looking account, so the app treats email as set up.
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->manager = User::factory()->manager()->create();

        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->target = $this->makeClass(level: 'Intermediate', position: 2);
        $this->advanced = $this->makeClass(level: 'Advanced', weekday: 3, at: '20:00', position: 3);
        app(SessionScheduler::class)->syncAll();
        $this->tuesday = ClassSession::query()->where('dance_class_id', $this->target->id)->where('date', '2027-01-05')->sole();

        foreach (['follower', 'follower', 'follower', 'leader'] as $role) {
            $this->enrol(User::factory()->create(), $this->target, $role);
        }
        $this->ana = User::factory()->create(['name' => 'Ana', 'locale' => 'es']);
        $this->bea = User::factory()->create(['name' => 'Bea']);
        $this->enrol($this->ana, $this->advanced, 'leader');
        $this->enrol($this->bea, $this->advanced, 'leader');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function enrol(User $user, DanceClass $class, string $role): void
    {
        Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $class->id, 'term_id' => $this->winter->id, 'role' => $role]);
    }

    public function test_cancelling_emails_everyone_expected_with_the_note(): void
    {
        SpotClaim::query()->create(['user_id' => $this->ana->id, 'class_session_id' => $this->tuesday->id, 'role' => 'leader', 'claimed_at' => now()]);

        $this->actingAs($this->manager)
            ->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => 'cancelled', 'note' => 'The teacher is ill'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('emails', ['sent' => 5, 'teachers' => 0, 'failed' => 0, 'mail_configured' => true]);

        Mail::assertSent(SessionCancelled::class, 5);
        Mail::assertSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($this->ana->email)
            && $m->note === 'The teacher is ill' && $m->locale === 'es');
        Mail::assertNotSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($this->bea->email));

        // Cancelling it again sends nothing new.
        $this->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => 'cancelled'])->assertJsonPath('emails', null);
        Mail::assertSent(SessionCancelled::class, 5);
    }

    public function test_the_teachers_of_the_class_are_told_too(): void
    {
        $marta = User::factory()->teacher()->create(['name' => 'Marta']);
        $off = User::factory()->teacher()->inactive()->create();
        $other = User::factory()->teacher()->create();
        $this->target->teachers()->attach([$marta->id, $off->id]);
        $this->advanced->teachers()->attach($other->id);

        $this->actingAs($this->manager)
            ->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => 'cancelled', 'note' => 'Room flooded'])
            ->assertJsonPath('emails.sent', 4)
            ->assertJsonPath('emails.teachers', 1);

        Mail::assertSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($marta->email) && $m->forTeacher && $m->note === 'Room flooded');
        Mail::assertNotSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($off->email) || $m->hasTo($other->email));

        $mail = (new SessionCancelled($this->tuesday->load('danceClass.room'), null, forTeacher: true))->locale('en');
        $mail->assertSeeInText('Your class Lindy hop Intermediate on Tuesday 5 January, 19:00 (Big) is cancelled. Its students are told too.');
        $this->assertStringContainsString('/teacher', $mail->render());
    }

    public function test_the_email_names_the_class_and_the_local_time(): void
    {
        $mail = (new SessionCancelled($this->tuesday->load('danceClass.room'), 'Sorry'))->locale('en');
        $mail->assertSeeInText('Lindy hop Intermediate on Tuesday 5 January, 19:00 (Big) is cancelled.');
        $mail->assertSeeInText('Sorry');
        $mail->assertHasSubject('Cancelled: Lindy hop Intermediate on Tuesday 5 January, 19:00');
    }

    public function test_typed_text_cannot_turn_into_a_link_in_an_email(): void
    {
        $this->tuesday->danceClass->room->update(['name' => '[Confirm your place](https://evil.example)']);
        $mail = (new SessionCancelled($this->tuesday->load('danceClass.room'), "Note\n[x]: https://evil.example\n![pic](https://evil.example/a.png)"))->locale('en');

        $html = $mail->render();
        $this->assertStringNotContainsString('href="https://evil.example', $html);
        $this->assertStringNotContainsString('<img src="https://evil.example', $html);
        $this->assertStringContainsString('[Confirm your place](https://evil.example)', $html, 'Shown as typed.');
    }

    public function test_cancelling_without_emails_or_without_an_email_account(): void
    {
        $this->actingAs($this->manager)
            ->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => 'cancelled', 'notify' => false])
            ->assertJsonPath('emails', null);
        Mail::assertNothingSent();

        $next = ClassSession::query()->where('dance_class_id', $this->target->id)->where('date', '2027-01-12')->sole();
        config(['mail.default' => 'log']);
        $this->patchJson("/api/manager/sessions/{$next->id}", ['status' => 'cancelled'])
            ->assertJsonPath('emails.mail_configured', false)
            ->assertJsonPath('emails.sent', 0);
    }

    public function test_students_choose_classes_to_hear_about(): void
    {
        $this->actingAs($this->ana)->getJson('/api/student/spot-alerts')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.class.id', $this->target->id)
            ->assertJsonPath('data.0.enabled', false);

        $this->putJson("/api/student/spot-alerts/{$this->target->id}", ['enabled' => true])->assertOk();
        $this->getJson('/api/student/spot-alerts')->assertJsonPath('data.0.enabled', true);
        // Their own class is not on the list.
        $this->putJson("/api/student/spot-alerts/{$this->advanced->id}", ['enabled' => true])->assertStatus(422);

        $this->putJson("/api/student/spot-alerts/{$this->target->id}", ['enabled' => false])->assertOk();
        $this->assertFalse(SpotAlert::query()->exists());
    }

    public function test_students_choose_every_class_in_one_go(): void
    {
        $this->actingAs($this->ana)->putJson('/api/student/spot-alerts/'.$this->target->id, ['enabled' => true])->assertOk();

        foreach ([true, true, false] as $on) {
            $this->putJson('/api/student/spot-alerts', ['enabled' => $on])->assertOk()->assertJsonPath('data.*.enabled', [$on]);
            $this->assertSame($on ? [$this->target->id] : [], SpotAlert::query()->pluck('dance_class_id')->all());
        }
        $this->putJson('/api/student/spot-alerts', [])->assertJsonValidationErrors('enabled');
    }

    public function test_one_email_per_date_to_students_who_asked_and_can_take_it(): void
    {
        SpotAlert::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->target->id]);
        $alerts = app(SpotAlerts::class);

        $this->assertSame(0, $alerts->run(), 'Nothing is open before the deadline.');

        CarbonImmutable::setTestNow('2027-01-05 14:05:00');
        $this->assertSame(1, $alerts->run());
        $this->assertSame(0, $alerts->run(), 'Only one email per date.');
        $this->assertSame(1, app(Outbox::class)->send());
        Mail::assertSent(SpotOpened::class, fn (SpotOpened $m) => $m->hasTo($this->ana->email) && $m->role === 'leader');
        Mail::assertNotSent(SpotOpened::class, fn (SpotOpened $m) => $m->hasTo($this->bea->email));
    }

    public function test_no_email_once_the_spot_is_taken_or_when_spots_are_off(): void
    {
        SpotAlert::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->target->id]);
        SpotAlert::query()->create(['user_id' => $this->bea->id, 'dance_class_id' => $this->target->id]);
        CarbonImmutable::setTestNow('2027-01-05 14:05:00');
        SpotClaim::query()->create(['user_id' => $this->ana->id, 'class_session_id' => $this->tuesday->id, 'role' => 'leader', 'claimed_at' => now()]);

        Setting::current()->update(['open_spots_enabled' => false]);
        $this->assertSame(0, app(SpotAlerts::class)->run());

        Setting::current()->update(['open_spots_enabled' => true]);
        $this->assertSame(1, app(SpotAlerts::class)->run());
        app(Outbox::class)->send();
        Mail::assertSent(SpotOpened::class, fn (SpotOpened $m) => $m->hasTo($this->bea->email));
        Mail::assertNotSent(SpotOpened::class, fn (SpotOpened $m) => $m->hasTo($this->ana->email));
    }

    public function test_a_late_absence_tells_the_waiting_students_at_once(): void
    {
        SpotAlert::query()->create(['user_id' => $this->bea->id, 'dance_class_id' => $this->target->id]);
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        Cache::forever(SpotAlerts::CRON_SEEN, now()->getTimestamp());
        $leader = Enrolment::query()->where('dance_class_id', $this->target->id)->where('role', 'leader')->sole()->user;

        $this->actingAs($leader)->postJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertCreated()->assertJsonPath('data.late', true);

        Mail::assertSent(SpotOpened::class, fn (SpotOpened $m) => $m->hasTo($this->bea->email));
    }

    public function test_the_scheduled_task_sends_them_and_the_app_stops_checking_by_itself(): void
    {
        SpotAlert::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->target->id]);
        CarbonImmutable::setTestNow('2027-01-05 14:05:00');

        $this->artisan('spots:alerts')->expectsOutputToContain('1 people told about open spots')->assertSuccessful();
        $this->artisan('outbox:send')->expectsOutputToContain('1 emails sent')->assertSuccessful();
        Mail::assertSent(SpotOpened::class, 1);
        $this->assertNotNull(Cache::get(SpotAlerts::CRON_SEEN));
        $this->actingAs($this->manager)->getJson('/api/manager/system')->assertJsonPath('cron.last_run', '2027-01-05T14:05:00Z');
    }

    public function test_without_cron_the_app_checks_while_people_use_it(): void
    {
        SpotAlert::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->target->id]);
        CarbonImmutable::setTestNow('2027-01-05 14:05:00');

        $this->actingAs($this->bea)->getJson('/api/student/spots')->assertOk();

        Mail::assertSent(SpotOpened::class, 1);
    }
}
