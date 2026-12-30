<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\Term;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use App\Support\Schedule\SchoolClock;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Reminds a student who is not signed up for a term (usually the next one)
 * to tell the school if they want to keep dancing, with the manager's note.
 * Sent by hand from the students list, to the students the manager picks.
 */
class RenewalReminder extends Mailable implements GoesToPhones
{
    use SerializesModels;

    public function __construct(public readonly Term $term, public readonly ?string $note) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.renewal_subject', ['term' => $this->term->name]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Reminders;
    }

    public static function noticeKind(): string
    {
        return 'renewal';
    }

    public function toPush(): PushText
    {
        return new PushText(__('mail.renewal_title', ['term' => $this->term->name]), __($this->bodyKey(), [
            'term' => $this->term->name,
            'date' => MailDates::day($this->term->starts_on, null),
        ]), 'student', note: $this->note);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.renewal-reminder', with: [
            'school' => MailText::school(),
            'title' => __('mail.renewal_title', ['term' => MailText::text($this->term->name)]),
            'body' => __($this->bodyKey(), [
                'term' => MailText::text($this->term->name),
                'date' => MailDates::day($this->term->starts_on, $this->locale),
            ]),
            // Not 'note': a public property of the same name would win over it.
            'noteText' => MailText::note($this->note),
            'url' => MailText::appUrl('student'),
        ]);
    }

    private function bodyKey(): string
    {
        $today = app(SchoolClock::class)->today()->toDateString();

        return $this->term->starts_on->toDateString() <= $today ? 'mail.renewal_body_started' : 'mail.renewal_body';
    }
}
