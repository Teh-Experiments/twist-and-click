<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\DanceClass;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Push\GoesToPhones;
use App\Support\Push\OpensPage;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student (or a teacher of the class) that a weekly class changes its day, time or room, and from when. */
class ScheduleChanged extends Mailable implements GoesToPhones
{
    use OpensPage, SerializesModels;

    /**
     * @param  array{weekday: int, starts_at: string, duration_minutes: int, room: string}|null  $before  null for a class that had not started
     * @param  array{weekday: int, starts_at: string, duration_minutes: int, room: string}  $after
     * @param  list<string>  $off  dates that are not held any more
     * @param  bool  $teaching  told to someone who teaches it
     */
    public function __construct(
        public readonly DanceClass $class,
        public readonly ?array $before,
        public readonly array $after,
        public readonly string $firstDate,
        public readonly array $off = [],
        public readonly bool $teaching = false,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.schedule_subject', ['class' => $this->class->title(), 'date' => $this->day('D MMMM')]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'schedule_change';
    }

    public function toPush(): PushText
    {
        $body = [
            __($this->before ? 'mail.schedule_body' : 'mail.schedule_body_start', ['class' => $this->class->title(), 'date' => $this->day('dddd D MMMM')]),
            __($this->before ? 'mail.schedule_now' : 'mail.schedule_when').' '.MailDates::times($this->after, null, plain: true).'.',
            $this->gone(),
            $this->notices(),
        ];

        return new PushText(__($this->before ? 'mail.schedule_title' : 'mail.schedule_title_start'), implode(' ', array_filter($body)), $this->page);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.schedule-changed', with: [
            'school' => MailText::school(),
            'name' => MailText::text($this->class->title()),
            'date' => $this->day('dddd D MMMM'),
            'old' => $this->before ? MailDates::times($this->before, $this->locale) : null,
            'new' => MailDates::times($this->after, $this->locale),
            // Not 'off': the public property of that name would win over it.
            'gone' => $this->gone(),
            'notices' => $this->notices(),
            'url' => MailText::appUrl($this->page),
        ]);
    }

    private function gone(): ?string
    {
        return $this->off ? trans_choice('mail.schedule_off', count($this->off), ['dates' => MailDates::days($this->off, $this->locale)]) : null;
    }

    /** On a new day of the week, the notices for the old dates go with them. */
    private function notices(): ?string
    {
        if ($this->before === null || $this->before['weekday'] === $this->after['weekday']) {
            return null;
        }

        return __($this->teaching ? 'mail.schedule_notices_teacher' : 'mail.schedule_notices');
    }

    /** The first date with the new times. */
    private function day(string $format): string
    {
        return MailDates::day($this->firstDate, $this->locale, $format);
    }
}
