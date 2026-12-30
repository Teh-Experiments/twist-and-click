<?php

namespace Tests\Feature;

use App\Mail\TestEmail;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\PasswordReset;
use App\Notifications\StudentInvitation;
use App\Support\Mail\Outbox;
use App\Support\Mail\SealedMessage;
use Carbon\CarbonImmutable;
use Illuminate\Console\Scheduling\CallbackEvent;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Env;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Symfony\Component\Mailer\Exception\TransportException;
use Tests\TestCase;

/** The email outbox: batches under the hourly limit, retries, the list in Settings. */
class OutboxTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    private Outbox $outbox;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create();
        $this->outbox = app(Outbox::class);
        CarbonImmutable::setTestNow('2027-01-05 10:00:00');
    }

    public function test_sends_in_order_and_never_past_the_hourly_limit(): void
    {
        Mail::fake();
        Setting::current()->update(['mail_hourly_limit' => 10]);
        $people = User::factory()->count(12)->create();
        $people->each(fn (User $u) => $this->outbox->add($u, new TestEmail, 'test'));

        $this->assertSame(3, $this->outbox->send(3));
        $this->assertSame(7, $this->outbox->send());
        $this->assertSame(0, $this->outbox->send(), 'The hour is full.');
        Mail::assertSent(TestEmail::class, 10);
        $this->assertSame(2, OutboxMessage::query()->waiting()->count());

        CarbonImmutable::setTestNow('2027-01-05 11:00:01');
        $this->assertSame(2, $this->outbox->send());
        $this->assertSame(['sent'], OutboxMessage::query()->distinct()->pluck('status')->all());
    }

    public function test_a_failed_email_is_tried_again_later_then_given_up(): void
    {
        $ana = User::factory()->create();
        $row = $this->outbox->add($ana, new TestEmail, 'test');
        Mail::shouldReceive('to')->andThrow(new TransportException('Connection refused'));

        $this->assertSame(0, $this->outbox->send());
        $row->refresh();
        $this->assertSame([OutboxMessage::WAITING, 1, 'Connection refused'], [$row->status, $row->attempts, $row->last_error]);
        $this->assertSame(0, $this->outbox->send(), 'Not before its next try.');

        foreach (range(2, OutboxMessage::MAX_ATTEMPTS) as $try) {
            CarbonImmutable::setTestNow(CarbonImmutable::now()->addHours(2));
            $this->outbox->send();
        }
        $this->assertSame(OutboxMessage::FAILED, $row->refresh()->status);

        $this->assertSame(1, $this->outbox->retryFailed());
        $this->assertSame([OutboxMessage::WAITING, 0], [$row->refresh()->status, $row->attempts]);
    }

    public function test_before_the_school_sets_up_its_email_account_it_reads_as_no_connection(): void
    {
        // Nothing in api/.env about it, as the wizard leaves it.
        Env::getRepository()->clear('MAIL_HOST');
        $smtp = (require config_path('mail.php'))['mailers']['smtp'];
        config(['mail.default' => 'smtp', 'mail.mailers.smtp' => ['port' => 1] + $smtp]);
        $row = $this->outbox->add($this->manager, new TestEmail, 'test');

        $this->outbox->send();

        $this->assertStringContainsString('Connection could not be established', (string) $row->refresh()->last_error);
    }

    public function test_too_late_emails_are_not_sent(): void
    {
        Mail::fake();
        $this->outbox->add(User::factory()->create(), new TestEmail, 'test', CarbonImmutable::now()->addMinutes(30));
        CarbonImmutable::setTestNow('2027-01-05 10:31:00');

        $this->assertSame(0, $this->outbox->send());
        Mail::assertNothingSent();
        $this->assertSame(OutboxMessage::EXPIRED, OutboxMessage::query()->value('status'));
    }

    public function test_invitations_keep_their_language_and_subject(): void
    {
        Notification::fake();
        $eva = User::factory()->create(['locale' => 'en']);

        $this->actingAs($this->manager)->postJson('/api/manager/students/invitations', ['ids' => [$eva->id]])
            ->assertOk()->assertJson(['sent' => 1]);

        Notification::assertSentTo($eva, StudentInvitation::class, fn (StudentInvitation $n) => $n->locale === 'en');
        $row = OutboxMessage::query()->sole();
        $this->assertSame([OutboxMessage::SENT, 'invitation'], [$row->status, $row->kind]);
        $this->assertStringContainsString('Swing BCN', $row->subject);
        $this->assertNotNull($eva->refresh()->invited_at);
    }

    public function test_managers_see_the_outbox_and_retry_failed_emails(): void
    {
        Mail::fake();
        $ana = User::factory()->create(['name' => 'Ana']);
        $this->outbox->add($ana, new TestEmail, 'test');
        $this->outbox->send();
        OutboxMessage::query()->create([
            'user_id' => $ana->id, 'kind' => 'cancellation', 'subject' => 'Clase cancelada', 'payload' => 'x',
            'status' => OutboxMessage::FAILED, 'attempts' => 5, 'last_error' => 'Auth failed', 'available_at' => now(),
        ]);

        $this->actingAs($this->manager)->getJson('/api/manager/system/outbox')
            ->assertOk()
            ->assertJsonPath('counts', ['waiting' => 0, 'failed' => 1, 'expired' => 0, 'sent_today' => 1])
            ->assertJsonPath('hourly_limit', 100)
            ->assertJsonPath('room', 99)
            ->assertJsonPath('daily_limit', null)
            ->assertJsonPath('paused_until', null)
            ->assertJsonPath('messages.0.error', 'Auth failed')
            ->assertJsonPath('messages.0.to.name', 'Ana')
            ->assertJsonMissingPath('messages.0.payload');
        $this->getJson('/api/manager/system/outbox?status=sent')->assertJsonCount(1, 'messages');

        $this->postJson('/api/manager/system/outbox/retry')->assertOk()->assertJsonPath('retried', 1);
        // The unreadable email is tried again, and dropped: nothing can be made of it.
        $this->assertSame(OutboxMessage::EXPIRED, OutboxMessage::query()->where('kind', 'cancellation')->value('status'));

        $this->actingAs($ana)->getJson('/api/manager/system/outbox')->assertForbidden();
    }

    public function test_a_waiting_email_cannot_be_read_in_the_table(): void
    {
        $ana = User::factory()->create(['email' => 'ana@example.com']);
        // The link of a reset email lets in whoever has it.
        $ana->sendPasswordResetNotification('the-secret-part-of-the-link');

        $stored = OutboxMessage::query()->sole()->payload;
        $this->assertStringNotContainsString('the-secret-part-of-the-link', $stored);
        $this->assertStringNotContainsString('PasswordReset', $stored);

        Notification::fake();
        $this->assertSame(1, $this->outbox->send());
        Notification::assertSentTo($ana, PasswordReset::class, fn (PasswordReset $sent) => $sent->token === 'the-secret-part-of-the-link');
    }

    public function test_a_row_this_app_did_not_write_is_never_read_as_an_email(): void
    {
        Mail::fake();
        $ana = User::factory()->create();
        // Written straight into the table by someone who got into the database.
        $row = OutboxMessage::query()->create([
            'user_id' => $ana->id, 'kind' => 'test', 'subject' => 'Hola', 'payload' => serialize(new TestEmail), 'available_at' => now(),
        ]);

        $this->assertSame(0, $this->outbox->send());

        Mail::assertNothingSent();
        $this->assertSame([OutboxMessage::EXPIRED, ''], [$row->refresh()->status, $row->payload]);
    }

    public function test_emails_left_waiting_by_an_earlier_version_are_encrypted_by_the_update(): void
    {
        Mail::fake();
        $ana = User::factory()->create();
        $row = OutboxMessage::query()->create([
            'user_id' => $ana->id, 'kind' => 'test', 'subject' => 'Hola', 'payload' => serialize(new TestEmail), 'available_at' => now(),
        ]);

        (require database_path('migrations/2026_12_25_000003_encrypt_waiting_emails.php'))->up();

        $this->assertStringNotContainsString('TestEmail', $row->refresh()->payload);
        $this->assertSame(1, $this->outbox->send());
        Mail::assertSent(TestEmail::class, 1);
    }

    public function test_the_school_sets_its_hourly_limit(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', ['mail_hourly_limit' => 5, 'current_password' => 'password'])
            ->assertJsonValidationErrors('mail_hourly_limit');
        $this->putJson('/api/manager/system/mail', ['mail_host' => null, 'mail_hourly_limit' => 250, 'current_password' => 'password'])
            ->assertOk()
            ->assertJsonPath('mail.account.mail_hourly_limit', 250);
    }

    public function test_without_cron_the_app_sends_the_outbox_while_people_use_it(): void
    {
        Mail::fake();
        $ana = User::factory()->create();
        OutboxMessage::query()->create([
            'user_id' => $ana->id, 'kind' => 'test', 'subject' => 'Hola', 'payload' => SealedMessage::seal(new TestEmail),
            'available_at' => now(),
        ]);

        $this->actingAs($ana)->getJson('/api/student/spots')->assertOk();

        Mail::assertSent(TestEmail::class, 1);
    }

    public function test_password_resets_go_first_and_always_find_room(): void
    {
        Mail::fake();
        Setting::current()->update(['mail_hourly_limit' => 40]);
        $person = User::factory()->create();
        for ($i = 0; $i < 45; $i++) {
            $this->outbox->add($person, new TestEmail, 'partner');
        }
        $this->outbox->add($person, new TestEmail, 'cancellation');
        // A twentieth of the hour is kept free.
        $this->assertSame(38, $this->outbox->send(60));
        $this->assertSame(0, OutboxMessage::query()->waiting()->where('kind', 'cancellation')->count(), 'Partner news go last.');

        $reset = $this->outbox->add($person, new TestEmail, 'password_reset');
        $this->assertSame(1, $this->outbox->send());
        $this->assertSame(OutboxMessage::SENT, $reset->fresh()->status);
    }

    public function test_an_email_can_be_taken_back_until_it_leaves(): void
    {
        Mail::fake();
        $person = User::factory()->create();
        $later = $this->outbox->add($person, new TestEmail, 'test', availableAt: CarbonImmutable::now()->addMinutes(10));
        $now = $this->outbox->add($person, new TestEmail, 'test');
        $this->assertSame(1, $this->outbox->send());
        $this->assertFalse($this->outbox->takeBack($now->id));
        $this->assertTrue($this->outbox->takeBack($later->id));
        $this->assertNull($later->fresh());
    }

    public function test_the_scheduled_task_never_starts_another_php(): void
    {
        // Many hostings don't allow it (proc_open is off), and its emails would never leave.
        $events = app(Schedule::class)->events();
        $this->assertNotEmpty($events);
        foreach ($events as $event) {
            $this->assertInstanceOf(CallbackEvent::class, $event, (string) $event->command);
        }
        $this->artisan('schedule:run')->assertSuccessful();
    }

    public function test_a_scheduled_task_at_any_minute_does_the_hourly_and_daily_work(): void
    {
        $this->travelTo('2027-01-05 10:17:00');
        $due = collect(app(Schedule::class)->dueEvents(app()))->map(fn ($e) => $e->description)->all();
        $this->assertSame([], array_diff(['audit:prune', 'achievements:refresh', 'recaps:clean', 'classes:changes', 'spots:alerts', 'outbox:send'], $due));
    }

    public function test_a_slow_email_server_does_not_outlast_the_lock(): void
    {
        $people = User::factory()->count(4)->create();
        $people->each(fn (User $u) => $this->outbox->add($u, new TestEmail, 'test'));
        // Each email takes a minute and a half.
        Mail::shouldReceive('to->locale->send')->andReturnUsing(fn () => CarbonImmutable::setTestNow(CarbonImmutable::now()->addSeconds(90)));

        $this->assertSame(3, $this->outbox->send());
        $this->assertSame(1, OutboxMessage::query()->waiting()->count());
        $this->assertSame(1, $this->outbox->send());
    }
}
