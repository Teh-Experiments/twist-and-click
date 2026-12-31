<?php

namespace Tests\Feature;

use App\Mail\TestEmail;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\Invitations;
use App\Support\Mail\Outbox;
use App\Support\Mail\SendingLimits;
use App\Support\Security\Audit;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\MailManager;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Testing\Fakes\MailFake;
use Symfony\Component\Mailer\Exception\TransportException;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** The outbox and the provider's limits: the school's own hourly and daily ones, and the pause when the provider refuses. */
class SendingLimitsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private Outbox $outbox;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create();
        $this->outbox = app(Outbox::class);
        CarbonImmutable::setTestNow('2027-01-05 10:00:00');
    }

    public function test_the_school_sets_or_removes_its_daily_limit(): void
    {
        $save = fn (?int $limit) => $this->actingAs($this->manager)
            ->putJson('/api/manager/system/mail', ['mail_host' => null, 'mail_daily_limit' => $limit, 'current_password' => 'password']);

        $save(5)->assertJsonValidationErrors('mail_daily_limit');
        $save(400)->assertOk()->assertJsonPath('mail.account.mail_daily_limit', 400)->assertJsonPath('mail.account.mail_hourly_limit', 100);
        $this->putJson('/api/manager/system/mail', ['mail_host' => null, 'mail_hourly_limit' => 90, 'current_password' => 'password'])
            ->assertJsonPath('mail.account.mail_daily_limit', 400);
        $save(null)->assertOk()->assertJsonPath('mail.account.mail_daily_limit', null);
    }

    public function test_never_goes_past_the_daily_limit_and_keeps_room_for_password_resets(): void
    {
        Mail::fake();
        Setting::current()->update(['mail_hourly_limit' => 1000, 'mail_daily_limit' => 40]);
        $person = User::factory()->create();
        for ($i = 0; $i < 45; $i++) {
            $this->outbox->add($person, new TestEmail, 'event');
        }
        $this->assertSame(38, $this->outbox->send(60));

        CarbonImmutable::setTestNow('2027-01-05 20:00:00');
        $this->assertSame(0, $this->outbox->send(60), 'Another hour, the same day.');
        $this->outbox->add($person, new TestEmail, 'password_reset');
        $this->assertSame(1, $this->outbox->send());

        CarbonImmutable::setTestNow('2027-01-06 10:00:01');
        $this->assertSame(7, $this->outbox->send(60));
    }

    public function test_emails_sent_at_once_count_for_the_limits_too(): void
    {
        Mail::fake();
        Notification::fake();
        $this->actingAs($this->manager)->postJson('/api/manager/system/test-email')->assertOk();
        $this->assertTrue(app(Invitations::class)->send(User::factory()->create()));
        Audit::record('mail_changed');
        $this->putJson('/api/profile', ['name' => 'Eva', 'email' => 'new@example.com', 'current_password' => 'password'])->assertOk();

        $this->getJson('/api/manager/system/outbox')->assertJsonPath('room', 96);
        $this->assertSame(['invitation', 'security', 'security', 'test'], OutboxMessage::query()->where('status', OutboxMessage::SENT)->orderBy('kind')->pluck('kind')->all());
    }

    /** The email server refuses with $answer, except the emails to $but. */
    private function refuseAll(string $answer, ?User $but = null): void
    {
        Mail::swap(new class(app('mail.manager'), $answer, $but) extends MailFake
        {
            public int $tries = 0;

            public function __construct(MailManager $manager, private string $answer, private ?User $but)
            {
                parent::__construct($manager);
            }

            public function to($users, $name = null)
            {
                if ($users->is($this->but)) {
                    return \Mockery::mock(['locale' => \Mockery::mock(['send' => null])]);
                }
                $this->tries++;

                throw new TransportException($this->answer);
            }
        });
    }

    private const DAILY = 'Expected response code "250" but got code "550", with message "550-5.4.5 Daily user sending limit exceeded."';

    public function test_waits_with_all_its_tries_when_the_provider_says_the_limit_is_reached(): void
    {
        $people = User::factory()->count(3)->create();
        $rows = $people->map(fn (User $u) => $this->outbox->add($u, new TestEmail, 'cancellation'));
        $this->refuseAll(self::DAILY);

        $this->assertSame(0, $this->outbox->send());
        $this->assertSame(0, $this->outbox->send());
        $this->assertSame(1, Mail::getFacadeRoot()->tries, 'The first refusal stops the rest.');
        $this->assertSame([0, 0, 0], $rows->map(fn (OutboxMessage $r) => $r->refresh()->attempts)->all());
        $this->actingAs($this->manager)->getJson('/api/manager/system/outbox')
            ->assertJsonPath('paused_until', '2027-01-05T11:00:00Z')->assertJsonPath('counts.waiting', 3);

        // Still full an hour later: one try, by another email, and another hour.
        CarbonImmutable::setTestNow('2027-01-05 11:00:01');
        $this->outbox->send();
        $this->assertSame(2, Mail::getFacadeRoot()->tries);
        $this->assertNotNull($rows[1]->refresh()->last_error);

        CarbonImmutable::setTestNow('2027-01-05 12:02:00');
        Mail::fake();
        $this->assertSame(3, $this->outbox->send());
    }

    public function test_a_password_reset_is_tried_in_the_pause_and_ends_it_when_it_leaves(): void
    {
        $ana = User::factory()->create();
        $late = User::factory()->create();
        $this->outbox->add($ana, new TestEmail, 'event');
        $this->refuseAll(self::DAILY);
        $this->outbox->send();

        $reset = $this->outbox->add($late, new TestEmail, 'password_reset');
        $this->outbox->send();
        $this->assertSame(1, $reset->refresh()->attempts, 'It uses its tries, further apart each time.');

        Mail::fake();
        CarbonImmutable::setTestNow('2027-01-05 10:02:00');
        $this->assertSame(1, $this->outbox->send());
        $this->assertNull(app(SendingLimits::class)->pausedUntil());
        $this->assertSame(1, $this->outbox->send(), 'The one that was refused no longer waits either.');
    }

    public function test_one_email_refused_while_others_leave_does_not_stop_the_rest(): void
    {
        [$ana, $eva] = User::factory()->count(2)->create();
        $odd = $this->outbox->add($ana, new TestEmail, 'event');
        $this->refuseAll(self::DAILY, but: $eva);
        $this->outbox->send();
        $this->outbox->add($eva, new TestEmail, 'event');

        CarbonImmutable::setTestNow('2027-01-05 11:00:30');
        $this->assertSame(1, $this->outbox->send());
        CarbonImmutable::setTestNow('2027-01-05 11:01:30');
        $this->outbox->send();
        $this->assertSame(1, $odd->refresh()->attempts);
        $this->assertNull(app(SendingLimits::class)->pausedUntil());
    }

    public function test_trying_again_or_another_account_ends_the_pause(): void
    {
        $this->actingAs($this->manager);
        $limits = app(SendingLimits::class);
        $limits->pauseFor(new OutboxMessage, self::DAILY);
        $this->postJson('/api/manager/system/outbox/retry')->assertOk()->assertJsonPath('retried', 0);
        $this->assertNull($limits->pausedUntil());

        $limits->pauseFor(new OutboxMessage, self::DAILY);
        $this->putJson('/api/manager/system/mail', ['mail_hourly_limit' => 50, 'current_password' => 'password'])->assertOk();
        $this->assertNotNull($limits->pausedUntil(), 'The same account.');
        $this->putJson('/api/manager/system/mail', ['mail_host' => 'smtp.other.test', 'mail_port' => 587, 'current_password' => 'password'])->assertOk();
        $this->assertNull($limits->pausedUntil());
    }

    public function test_tells_a_reached_limit_from_other_refusals(): void
    {
        foreach ([
            self::DAILY,
            '550 5.4.5 Daily SMTP relay limit exceeded for user.',
            '450 4.2.1 Peak SMTP relay limit exceeded for this customer.',
            '454 4.7.0 Too many login attempts, please try again later.',
            '550 Domain school.test has exceeded the max emails per hour (124/100 (124%)) allowed. Message will be reattempted later',
            '450 Requested mail action not taken: mailbox unavailable. Mail send limit exceeded.',
            '421 Rate limit reached. Please try again later',
            '451 4.7.1 Sender domain is newly registered: rate limited, try again later',
            '550 5.7.0 Mail quota exceeded for classes@school.test',
            "550 5.1.90 Your message can't be sent because you've reached your daily limit for message recipients",
            '454 Throttling failure: Daily message quota exceeded.',
        ] as $answer) {
            $this->assertTrue(SendingLimits::refused($answer), $answer);
        }
        foreach ([
            null,
            'Connection refused',
            '535 5.7.8 Username and Password not accepted',
            '550 5.1.1 The email account that you tried to reach does not exist',
            "452 4.2.2 The recipient's inbox is out of storage space.",
            '552 Requested mail action aborted: exceeded storage allocation, quota exceeded',
            '550 Mailbox quota exceeded',
            '552 5.3.4 Message size exceeds fixed limit',
            '450 4.2.1 The user you are trying to contact is receiving email at a rate that prevents additional messages from being delivered.',
            '432 4.3.2 Concurrent connections limit exceeded',
        ] as $answer) {
            $this->assertFalse(SendingLimits::refused($answer), (string) $answer);
        }
    }
}
