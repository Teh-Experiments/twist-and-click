<?php

namespace Tests\Feature;

use App\Mail\EmailChanged;
use App\Mail\EventNews;
use App\Mail\SessionCancelled;
use App\Mail\SpotOpened;
use App\Models\ClassSession;
use App\Models\Event as SchoolEvent;
use App\Models\Room;
use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Mail\Events\MessageSent;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\Mime\Email;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * What emails look like once they leave, HTML and plain text: found by sending
 * every email to a real (local) mail server. Today is Monday 2027-01-04.
 */
class EmailTextTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private ClassSession $session;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create();
        $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->makeClass(level: 'Intermediate', room: 'Sala *1*');
        app(SessionScheduler::class)->syncAll();
        $this->session = ClassSession::query()->where('date', '2027-01-12')->sole();
    }

    public function test_a_note_keeps_its_lines_and_the_plain_text_has_no_markdown_escapes(): void
    {
        $email = $this->sent(fn () => Mail::to('ana@example.com')->locale('es')->send(
            new SessionCancelled($this->session, "¡Lo sentimos!\nNos vemos el [jueves](https://evil.example)"),
        ));

        $text = (string) $email->getTextBody();
        $this->assertStringContainsString('(Sala *1*)', $text);
        $this->assertStringContainsString('¡Lo sentimos!', $text);
        $this->assertStringContainsString('Nos vemos el [jueves](https://evil.example)', $text);
        $this->assertStringNotContainsString('\\', $text);

        $html = (string) $email->getHtmlBody();
        $this->assertMatchesRegularExpression('/¡Lo sentimos!<br ?\/?>/', $html);
        $this->assertStringNotContainsString('href="https://evil.example"', $html);
    }

    public function test_spanish_dates_say_de_and_english_ones_do_not(): void
    {
        $this->assertSame('martes 12 de enero, 19:00', MailDates::when($this->session, 'es'));
        $this->assertSame('Tuesday 12 January, 19:00', MailDates::when($this->session, 'en'));
        $this->assertSame('12 de enero de 2027', MailDates::day('2027-01-12', 'es', 'D MMMM YYYY'));
    }

    public function test_the_header_and_footer_carry_the_schools_name_of_today(): void
    {
        config(['app.name' => 'Name when installed']);
        Setting::current()->update(['school_name' => 'Swing Nou']);

        $html = (string) $this->sent(fn () => Mail::to('ana@example.com')->locale('es')->send(new SessionCancelled($this->session, null)))->getHtmlBody();

        $this->assertStringNotContainsString('Name when installed', $html);
        $this->assertStringContainsString('© 2027 Swing Nou.', str_replace((string) date('Y'), '2027', $html));
    }

    public function test_people_without_a_language_are_written_to_in_the_schools_not_the_managers(): void
    {
        $email = $this->sent(fn () => $this->actingAs($this->manager)->withHeader('Accept-Language', 'en')
            ->postJson('/api/manager/students', ['name' => 'Ana', 'email' => 'ana@example.com'])->assertCreated());
        $this->assertSame('Tu cuenta en Swing BCN', $email->getSubject());

        $student = User::factory()->create(['locale' => 'en', 'email' => 'old@example.com']);
        Mail::fake();
        $this->actingAs($student)->withHeader('Accept-Language', 'es')
            ->putJson('/api/profile', ['name' => 'Bea', 'email' => 'new@example.com', 'locale' => 'en', 'current_password' => 'password'])->assertOk();
        Mail::assertSent(EmailChanged::class, fn (EmailChanged $mail) => $mail->hasTo('old@example.com') && $mail->locale === 'en');
    }

    public function test_the_warning_about_a_new_email_account_goes_through_the_old_one(): void
    {
        Setting::current()->update(['mail_host' => 'smtp.old.test', 'mail_port' => 587, 'mail_username' => 'a@school.test', 'mail_password' => 'x']);
        $hosts = [];
        Event::listen(MessageSending::class, function () use (&$hosts) {
            $hosts[] = config('mail.mailers.smtp.host');

            // Nothing leaves the test.
            return false;
        });

        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', [
            'mail_host' => 'smtp.attacker.test', 'mail_port' => 587, 'mail_username' => 'b', 'mail_password' => 'y', 'current_password' => 'password',
        ])->assertOk();

        $this->assertSame(['smtp.old.test'], $hosts);
        $this->assertSame('smtp.attacker.test', Setting::current()->mail_host);
    }

    public function test_a_server_without_a_login_needs_no_password_and_forgets_the_old_one(): void
    {
        Mail::fake();
        Setting::current()->update(['mail_host' => 'smtp.old.test', 'mail_port' => 587, 'mail_username' => 'a@school.test', 'mail_password' => 'x']);

        $this->actingAs($this->manager)->putJson('/api/manager/system/mail', [
            'mail_host' => '127.0.0.1', 'mail_port' => 1025, 'mail_username' => null, 'current_password' => 'password',
        ])->assertOk()->assertJsonPath('mail.account.has_password', false);

        $this->assertNull(Setting::current()->mail_password);
    }

    /** The one email this sends, as the mail server would get it. */
    private function sent(callable $send): Email
    {
        $emails = [];
        Event::listen(MessageSent::class, function (MessageSent $event) use (&$emails) {
            $emails[] = $event->message;
        });
        $send();
        $this->assertCount(1, $emails);

        return $emails[0];
    }

    public function test_what_someone_typed_stays_on_one_line_and_starts_no_list(): void
    {
        $this->assertSame('\\- one two', MailText::text("- one\r\n\n\ttwo "));
        $this->assertSame('1\\. one', MailText::text('1. one'));
        $this->assertSame("\\- one  \n1\\. two", MailText::note("- one\n1. two"));
        $this->assertSame('Ana and Ben', MailText::line("Ana\nand\u{2028}Ben"));
    }

    public function test_the_schools_name_is_never_a_link(): void
    {
        Setting::current()->update(['school_name' => '[Pay here](https://evil.example)']);
        $email = $this->sent(fn () => Mail::to('ana@example.com')->locale('es')->send(new SessionCancelled($this->session, '1. bring - shoes')));
        $this->assertStringNotContainsString('href="https://evil.example"', (string) $email->getHtmlBody());
        $this->assertStringContainsString('1. bring - shoes', (string) $email->getTextBody());
        $this->assertStringNotContainsString('\\', (string) $email->getTextBody());
    }

    public function test_what_a_manager_typed_about_an_event_is_shown_as_typed_and_never_a_link(): void
    {
        $typed = '[Pay here](https://evil.example)';
        $event = SchoolEvent::query()->create([
            'name' => 'Ball *2027*', 'kind' => 'other', 'state' => 'published', 'tagline' => $typed, 'venue' => $typed, 'price' => $typed,
        ]);

        $email = $this->sent(fn () => Mail::to('ana@example.com')->locale('en')->send(new EventNews($event, 'published')));

        $this->assertStringNotContainsString('href="https://evil.example"', (string) $email->getHtmlBody());
        $this->assertStringContainsString('Ball *2027*', (string) $email->getHtmlBody());
        $this->assertStringContainsString('Where: '.$typed, (string) $email->getTextBody());
        $this->assertStringContainsString('Price: '.$typed, (string) $email->getTextBody());
    }

    public function test_a_long_event_lists_its_next_six_dates(): void
    {
        $event = SchoolEvent::query()->create(['name' => 'Practice', 'kind' => 'other', 'state' => 'published']);
        // Fourteen Mondays; three have gone by.
        $event->dates()->createMany(array_map(fn (int $week) => ['starts_on' => CarbonImmutable::parse('2026-12-14')->addWeeks($week)->toDateString()], range(0, 13)));
        // A camp that began last week and is still on.
        $event->dates()->create(['starts_on' => '2026-12-30', 'ends_on' => '2027-01-05']);

        $email = $this->sent(fn () => Mail::to('ana@example.com')->locale('en')->send(new EventNews($event, 'changed')));

        preg_match_all('/^- (.+)$/m', (string) $email->getTextBody(), $dates);
        $this->assertSame([
            '30 December – 5 January 2027', 'Monday 4 January', 'Monday 11 January', 'Monday 18 January', 'Monday 25 January', 'Monday 1 February',
        ], array_map(trim(...), $dates[1]));
    }

    public function test_an_open_spot_is_in_the_room_of_that_date(): void
    {
        $this->session->update(['room_id' => Room::query()->create(['name' => 'Attic'])->id]);

        $email = $this->sent(fn () => Mail::to('ana@example.com')->locale('en')->send(new SpotOpened($this->session->refresh(), 'follower')));

        $this->assertStringContainsString('on Tuesday 12 January, 19:00 (Attic).', (string) $email->getTextBody());
    }
}
