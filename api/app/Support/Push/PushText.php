<?php

namespace App\Support\Push;

use App\Models\ClassSession;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Privacy\FirstName;
use Illuminate\Support\Str;

/**
 * What a notification says: plain text, short enough for a phone's lock
 * screen, and the page it opens. With a long list or a message from the school
 * it opens the Notices page, where the whole of it is.
 */
class PushText
{
    /** A phone shows about four lines. The whole message must stay under 4 KB once encrypted. */
    private const MAX_BODY = 400;

    /**
     * @param  list<string>  $lines  a list the body leads to, as the classes a holiday cancels
     * @param  string|null  $note  what someone at the school wrote: only in the app, since anyone can see a lock screen
     * @param  bool  $noteOnPage  whether that page shows the note too
     * @param  string|null  $person  another student it names: a lock screen shows only their first name
     */
    public function __construct(
        public readonly string $title,
        public readonly string $body,
        public readonly string $path,
        public readonly array $lines = [],
        public readonly ?string $note = null,
        private readonly bool $noteOnPage = false,
        private readonly ?string $person = null,
    ) {}

    /**
     * "Lindy hop Beginners, Tuesday 12 January, 19:00", for each.
     *
     * @param  iterable<ClassSession>  $sessions
     * @return list<string>
     */
    public static function classes(iterable $sessions): array
    {
        return collect($sessions)->map(fn (ClassSession $s) => $s->danceClass->title().', '.MailDates::when($s, null))->values()->all();
    }

    /**
     * The message as browsers expect it. An iPhone with iOS 18.4 or later
     * reads this shape by itself ("Declarative Web Push", which 8030 marks);
     * everywhere else web/public/sw.js reads it.
     */
    public function payload(string $locale): string
    {
        $body = $this->short(implode(' ', array_filter([$this->body, implode('; ', $this->lines), $this->note === null ? null : (string) __('push.with_note')])));
        $cut = mb_strlen($body) > self::MAX_BODY;

        return json_encode([
            'web_push' => 8030,
            'notification' => [
                'title' => Str::limit($this->short($this->title), 120, '…'),
                'body' => Str::limit($body, self::MAX_BODY, '…'),
                'lang' => $locale,
                'navigate' => MailText::appUrl($cut || ($this->note !== null && ! $this->noteOnPage) ? 'notices' : $this->path),
            ],
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    private function short(string $text): string
    {
        $text = MailText::line($text);
        $name = MailText::line($this->person);

        return $name === '' ? $text : str_replace($name, FirstName::of($name), $text);
    }
}
