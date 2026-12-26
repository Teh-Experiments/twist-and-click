<?php

namespace Tests\Feature;

use App\Mail\HolidayClosed;
use App\Mail\SessionCancelled;
use App\Models\ClassSession;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Push\GoesToPhones;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Events\MessageSent;
use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Traits\Localizable;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Mime\Email;
use Tests\Support\EveryEmail;
use Tests\TestCase;

/**
 * The words of every email, in every language, as they leave the outbox, and
 * of the notification that can go instead, as a phone shows it. The
 * right ones are in tests/Fixtures/emails, one file for each language. After
 * changing a text on purpose, write them again and read what changed:
 *
 *   UPDATE_EMAILS=1 php artisan test --filter=EveryEmailTest
 */
class EveryEmailTest extends TestCase
{
    use Localizable, RefreshDatabase;

    /** Texts for a number that never comes up: a link that lasts one minute. */
    private const NEVER_ONE = ['mail.reset_expiry'];

    protected function setUp(): void
    {
        parent::setUp();
        // 11:00 in Madrid.
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        config(['app.url' => 'https://school.example']);
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'es', 'mail_hourly_limit' => 1000]);
    }

    /** @return array<string, array{string}> */
    public static function languages(): array
    {
        return ['es' => ['es'], 'en' => ['en'], 'fr' => ['fr'], 'de' => ['de']];
    }

    #[DataProvider('languages')]
    public function test_every_email_says_what_it_should(string $lang): void
    {
        $file = base_path("tests/Fixtures/emails/$lang.txt");
        $written = '';
        $sent = [];
        foreach ((new EveryEmail($lang))->all() as $name => [$user, $message]) {
            $email = $this->sent($user, $message);
            $lines = $this->lines($email);
            $sent[$name] = [$lines, $email];
            $written .= "=== $name\n".$email->getSubject()."\n\n".implode("\n", $lines)."\n".$this->onAPhone($user, $message)."\n";
        }
        if (getenv('UPDATE_EMAILS')) {
            File::put($file, $written);
        }

        $right = $this->byName(File::get($file));
        foreach ($this->byName($written) as $name => $text) {
            $this->assertSame($right[$name] ?? '(no text yet)', $text, "The email \"$name\" in \"$lang\" is not as in $file.");
        }
        $this->assertSame($right, $this->byName($written));
        foreach ($sent as $name => [$lines, $email]) {
            $this->assertTheDesignSaysTheSame($lines, $email, "$lang: $name");
        }
    }

    #[DataProvider('languages')]
    public function test_every_text_for_emails_is_in_one_of_them(string $lang): void
    {
        $emails = File::get(base_path("tests/Fixtures/emails/$lang.txt"));
        $texts = collect(['mail', 'invitation'])->flatMap(fn (string $group) => collect(trans($group, [], $lang))->mapWithKeys(fn (string $t, string $key) => ["$group.$key" => $t]))
            ->merge(collect(['subject', 'title', 'body'])->mapWithKeys(fn (string $k) => ["system.test_email_$k" => trans("system.test_email_$k", [], $lang)]));

        foreach ($texts as $key => $text) {
            foreach (explode('|', in_array($key, self::NEVER_ONE, true) ? (string) strrchr($text, '|') : $text) as $form) {
                $pattern = preg_replace('/\\\\:[a-z]+/', '.+', preg_quote($form, '/'));
                $this->assertMatchesRegularExpression("/$pattern/u", $emails, "No email shows $key in \"$lang\".");
            }
        }
    }

    public function test_no_kind_of_email_is_left_out(): void
    {
        $kinds = collect(['Mail', 'Notifications'])
            ->flatMap(fn (string $folder) => array_map(fn ($file) => "App\\$folder\\".$file->getFilenameWithoutExtension(), File::files(app_path($folder))));
        $tested = collect((new EveryEmail('es'))->all())->map(fn (array $email) => $email[1]::class)->unique();

        $this->assertSame([], $kinds->diff($tested)->values()->all());
    }

    /** What the notification says and the page it opens; nothing for the ones that are only emails. */
    private function onAPhone(User $user, Mailable|Notification $message): string
    {
        if (! $message instanceof GoesToPhones) {
            return '';
        }
        $locale = (string) $user->locale;
        $says = json_decode($this->withLocale($locale, fn () => $message->toPush()->payload($locale)), true)['notification'];
        $page = preg_replace('/\d+/', 'ID', str_replace('https://school.example', '', $says['navigate']));

        return "\nOn a phone, opens $page\n{$says['title']}\n{$says['body']}\n";
    }

    /** The email as the mail server would get it. */
    private function sent(User $user, Mailable|Notification $message): Email
    {
        $emails = [];
        Event::forget(MessageSent::class);
        Event::listen(MessageSent::class, function (MessageSent $event) use (&$emails) {
            $emails[] = $event->message;
        });
        // One about a cancelled class only leaves while the class is cancelled; the others, while it is on.
        ClassSession::query()->update(['status' => $message instanceof SessionCancelled || $message instanceof HolidayClosed ? 'cancelled' : 'scheduled']);
        $row = app(Outbox::class)->add($user, $message, 'test');
        app(Outbox::class)->send();

        $this->assertCount(1, $emails, (string) OutboxMessage::query()->find($row->id)?->last_error);
        $this->assertSame($user->email, $emails[0]->getTo()[0]->getAddress());
        // The list in Settings shows the subject the person sees.
        $this->assertSame($row->subject, $emails[0]->getSubject());

        return $emails[0];
    }

    /** @return list<string> the plain text version without empty lines, nor the header and footer all emails share */
    private function lines(Email $email): array
    {
        // Ids are not the same in every database.
        $text = (string) preg_replace('#/(events|sessions)/\d+#', '/$1/ID', (string) $email->getTextBody());
        $lines = array_values(array_filter(array_map(trim(...), explode("\n", $text)), fn (string $line) => $line !== ''));
        $this->assertSame('Swing BCN: https://school.example', $lines[0]);
        $this->assertStringStartsWith('© ', $lines[count($lines) - 1]);

        return array_slice($lines, 1, -1);
    }

    /**
     * What most people see is the version with the school's colours: it has the same words, and the same links.
     *
     * @param  list<string>  $lines
     */
    private function assertTheDesignSaysTheSame(array $lines, Email $email, string $name): void
    {
        $words = fn (string $html) => trim((string) preg_replace('/\s+/u', ' ', str_replace('*', '', html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5))));
        $html = (string) $email->getHtmlBody();
        $design = $words((string) preg_replace('#<(style|title)\b.*?</\1>#s', '', $html));
        foreach ($lines as $line) {
            if (preg_match('#^(.+): (https://\S+)$#', $line, $button)) {
                $line = $button[1];
                $this->assertStringContainsString('href="'.str_replace('/ID', '/', e($button[2])), $html, $name);
            }
            $this->assertStringContainsString($words((string) preg_replace('/^(# |- )/', '', $line)), $design, $name);
        }
    }

    /** @return array<string, string> */
    private function byName(string $file): array
    {
        $texts = [];
        foreach (array_filter(explode('=== ', $file)) as $text) {
            [$name, $body] = explode("\n", $text, 2);
            $texts[$name] = trim($body);
        }

        return $texts;
    }
}
