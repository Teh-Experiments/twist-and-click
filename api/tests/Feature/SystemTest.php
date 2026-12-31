<?php

namespace Tests\Feature;

use App\Mail\TestEmail;
use App\Models\Challenge;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Room;
use App\Models\Setting;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Demo\DemoSchool;
use App\Support\Mail\SchoolMail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** The System card: database update after a new version, test email, demo data. */
class SystemTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create();
    }

    public function test_only_managers_hear_whether_the_school_can_send_emails(): void
    {
        $told = fn (User $user) => $this->actingAs($user)->getJson('/api/session')->assertOk()->json('school.mail_configured');
        $manager = User::factory()->manager()->create();
        config(['mail.default' => 'log']);
        $this->assertFalse($told($manager));
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->assertTrue($told($manager));
        $this->assertNull($told(User::factory()->create()));
    }

    public function test_shows_version_database_and_mail_status(): void
    {
        $this->actingAs($this->manager)->getJson('/api/manager/system')
            ->assertOk()
            ->assertJsonPath('version', 'dev')
            ->assertJsonPath('database.pending_migrations', [])
            ->assertJsonPath('demo_data', false)
            ->assertJsonStructure(['php', 'database' => ['driver'], 'mail' => ['mailer', 'configured', 'from']]);
    }

    public function test_pending_migrations_close_the_app_until_a_manager_updates(): void
    {
        // As if a new version with one more migration had just been uploaded.
        Artisan::call('migrate:rollback', ['--step' => 1]);
        $student = User::factory()->create();

        $this->actingAs($student)->getJson('/api/session')->assertOk()->assertJsonPath('update_required', true);
        $this->actingAs($student)->getJson('/api/student/sessions')
            ->assertStatus(503)
            ->assertJsonPath('update_required', true);
        $this->actingAs($student)->postJson('/api/manager/system/update')->assertForbidden();

        $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertStatus(503);
        $pending = $this->actingAs($this->manager)->getJson('/api/manager/system')
            ->assertOk()
            ->json('database.pending_migrations');
        $this->assertCount(1, $pending);

        $this->actingAs($this->manager)->postJson('/api/manager/system/update')
            ->assertOk()
            ->assertJsonPath('applied', $pending);

        $this->actingAs($this->manager)->getJson('/api/session')->assertJsonPath('update_required', false);
        $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertOk();
    }

    public function test_sends_a_test_email_to_the_manager(): void
    {
        Mail::fake();

        $this->actingAs($this->manager)->postJson('/api/manager/system/test-email')
            ->assertOk()
            ->assertJsonPath('sent_to', $this->manager->email);

        Mail::assertSent(TestEmail::class, fn (TestEmail $mail) => $mail->hasTo($this->manager->email));
    }

    public function test_a_failing_mail_server_gives_a_readable_error(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);

        $this->actingAs($this->manager)->postJson('/api/manager/system/test-email')
            ->assertStatus(422)
            ->assertJsonValidationErrors('mail');
    }

    public function test_the_email_account_can_be_set_from_settings(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', [
            'mail_host' => 'smtp.myhosting.test',
            'mail_port' => 465,
            'mail_username' => 'clases@school.test',
            'mail_password' => 'mail-secret',
            'mail_from_name' => 'Swing BCN',
            'current_password' => 'password',
        ])
            ->assertOk()
            ->assertJsonPath('mail.source', 'app')
            ->assertJsonPath('mail.configured', true)
            ->assertJsonPath('mail.from', 'clases@school.test')
            ->assertJsonPath('mail.account.has_password', true)
            ->assertJsonMissingPath('mail.account.mail_password');

        // Stored encrypted, and applied when an email is sent.
        $this->assertNotSame('mail-secret', DB::table('settings')->value('mail_password'));
        SchoolMail::apply();
        $this->assertSame('smtps', config('mail.mailers.smtp.scheme'));
        $this->assertSame('mail-secret', config('mail.mailers.smtp.password'));

        // Saving without a password keeps the old one.
        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', [
            'mail_host' => 'smtp.myhosting.test',
            'mail_port' => 587,
            'mail_username' => 'clases@school.test',
            'current_password' => 'password',
        ])->assertOk();
        $this->assertSame('mail-secret', Setting::current()->mail_password);

        // An empty server goes back to api/.env.
        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', ['mail_host' => '', 'current_password' => 'password'])
            ->assertOk()
            ->assertJsonPath('mail.source', 'file');
        $this->assertNull(Setting::current()->mail_password);

        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', ['mail_host' => 'x.test', 'current_password' => 'password'])
            ->assertJsonValidationErrors('mail_port');
    }

    public function test_an_email_password_with_spaces_around_it_is_kept_as_typed(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', [
            'mail_host' => 'smtp.myhosting.test', 'mail_port' => 465, 'mail_username' => 'clases@school.test',
            'mail_password' => ' mail secret ', 'current_password' => 'password',
        ])->assertOk();
        $this->assertSame(' mail secret ', Setting::current()->mail_password);
    }

    public function test_the_email_account_needs_the_managers_password(): void
    {
        $account = ['mail_host' => 'smtp.myhosting.test', 'mail_port' => 465, 'mail_username' => 'clases@school.test', 'mail_password' => 'mail-secret'];

        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', $account)
            ->assertJsonValidationErrors('current_password');
        $this->putJson('/api/manager/system/mail', $account + ['current_password' => 'wrong'])
            ->assertJsonValidationErrors('current_password');
        $this->assertNull(Setting::current()->mail_host);
    }

    public function test_the_saved_password_never_goes_to_another_server(): void
    {
        Setting::current()->update(['mail_host' => 'smtp.myhosting.test', 'mail_port' => 465, 'mail_username' => 'clases@school.test', 'mail_password' => 'mail-secret']);

        // Someone points the account at their own server, keeping the saved password: refused.
        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', [
            'mail_host' => 'mail.attacker.test', 'mail_port' => 465, 'mail_username' => 'clases@school.test', 'current_password' => 'password',
        ])->assertJsonValidationErrors('mail_password');
        $this->putJson('/api/manager/system/mail', [
            'mail_host' => 'smtp.myhosting.test', 'mail_port' => 465, 'mail_username' => 'other@school.test', 'current_password' => 'password',
        ])->assertJsonValidationErrors('mail_password');
        $this->assertSame('smtp.myhosting.test', Setting::current()->mail_host);

        // With the password typed again, the new server is fine.
        $this->putJson('/api/manager/system/mail', [
            'mail_host' => 'mail.new.test', 'mail_port' => 465, 'mail_username' => 'clases@school.test', 'mail_password' => 'new-secret', 'current_password' => 'password',
        ])->assertOk();
        $this->assertSame('new-secret', Setting::current()->mail_password);
    }

    public function test_a_failed_test_email_does_not_echo_the_servers_answer(): void
    {
        Mail::shouldReceive('forgetMailers')->andReturnSelf();
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('Expected response code "250" but got code "535", with message "535 secret-internal-banner"'));

        $res = $this->actingAs($this->manager)->postJson('/api/manager/system/test-email')->assertJsonValidationErrors('mail');
        $this->assertStringNotContainsString('secret-internal-banner', $res->json('errors.mail.0'));
    }

    public function test_demo_data_is_removed_without_touching_what_the_school_added(): void
    {
        app(DemoSchool::class)->build();
        $this->assertGreaterThan(0, DanceClass::query()->count());
        $this->assertGreaterThan(0, Enrolment::query()->count());
        $this->assertSame(1, Challenge::query()->count());
        $this->assertSame(1, StudentPause::query()->count());

        // Added by the school after the demo.
        $room = Room::query()->create(['name' => 'Estudio', 'capacity' => 15]);
        $challenge = Challenge::query()->create(['title' => 'Spring', 'target' => 50, 'starts_on' => '2027-03-01', 'ends_on' => '2027-03-31']);
        $discipline = Discipline::query()->create(['name' => 'Tango', 'partnered' => true]);
        $student = User::factory()->create(['email' => 'real@student.test']);

        $this->actingAs($this->manager)->getJson('/api/manager/system')->assertJsonPath('demo_data', true);
        $this->actingAs($this->manager)->deleteJson('/api/manager/system/demo-data', ['current_password' => 'password'])->assertNoContent();

        $this->assertSame(0, DanceClass::query()->count());
        $this->assertSame(0, Enrolment::query()->count());
        $this->assertSame(0, Term::query()->count());
        $this->assertSame(0, StudentPause::query()->count());
        $this->assertSame([$challenge->id], Challenge::query()->pluck('id')->all());
        $this->assertSame([$room->id], Room::query()->pluck('id')->all());
        $this->assertSame([$discipline->id], Discipline::query()->pluck('id')->all());
        $this->assertSame(
            [$this->manager->id, $student->id],
            User::query()->orderBy('id')->pluck('id')->all(),
        );
        $this->actingAs($this->manager)->getJson('/api/manager/system')->assertJsonPath('demo_data', false);
    }

    public function test_removing_the_example_asks_for_the_password_and_says_who_of_the_school_is_in_it(): void
    {
        app(DemoSchool::class)->build();
        $system = fn () => $this->actingAs($this->manager)->getJson('/api/manager/system')->assertOk()->json('demo_own_students');
        $this->assertSame(0, $system());
        $student = User::factory()->create();
        $example = DanceClass::query()->firstOrFail();
        foreach (Term::query()->limit(2)->pluck('id') as $term) {
            Enrolment::query()->create(['user_id' => $student->id, 'dance_class_id' => $example->id, 'term_id' => $term, 'role' => 'leader']);
        }
        $this->assertSame(1, $system());

        $this->deleteJson('/api/manager/system/demo-data')->assertJsonValidationErrors('current_password');
        $this->deleteJson('/api/manager/system/demo-data', ['current_password' => 'wrong'])->assertJsonValidationErrors('current_password');
        $this->assertGreaterThan(0, DanceClass::query()->count());

        $this->deleteJson('/api/manager/system/demo-data', ['current_password' => 'password'])->assertNoContent();
        $this->assertSame([0, 0], [$system(), Enrolment::query()->count()]);
    }

    public function test_an_example_room_and_discipline_stay_while_a_class_of_the_school_uses_them(): void
    {
        app(DemoSchool::class)->build();
        $example = DanceClass::query()->firstOrFail();
        $other = Room::query()->whereKeyNot($example->room_id)->firstOrFail();
        $own = DanceClass::query()->create($example->only(['discipline_id', 'level_id', 'room_id', 'duration_minutes']) + ['weekday' => 7, 'starts_at' => '10:00']);
        // From another day on it is held in a second room.
        $own->scheduleChange()->create($own->only(['weekday', 'starts_at', 'duration_minutes']) + ['room_id' => $other->id, 'from_date' => '2099-01-01']);

        $this->actingAs($this->manager)->deleteJson('/api/manager/system/demo-data', ['current_password' => 'password'])->assertNoContent();

        $this->assertSame([$own->id], DanceClass::query()->pluck('id')->all());
        $this->assertSame([$own->discipline_id], Discipline::query()->pluck('id')->all());
        $this->assertEqualsCanonicalizing([$own->room_id, $other->id], Room::query()->pluck('id')->all());
    }
}
