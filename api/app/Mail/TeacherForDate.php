<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\ClassSession;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Push\GoesToPhones;
use App\Support\Push\OpensPage;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a teacher that they teach one date of a class, or that someone else does. */
class TeacherForDate extends Mailable implements GoesToPhones
{
    use OpensPage, SerializesModels;

    public function __construct(
        public readonly ClassSession $session,
        public readonly bool $teaching,
        public readonly ?string $note = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __($this->teaching ? 'mail.teaching_subject' : 'mail.not_teaching_subject', [
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, $this->locale),
        ]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'teacher_change';
    }

    public function toPush(): PushText
    {
        $kind = $this->teaching ? 'teaching' : 'not_teaching';
        $names = $this->session->teacherLabel();
        $after = match (true) {
            $this->teaching => __('mail.teaching_after'),
            $names !== null => __('mail.not_teaching_who', ['names' => $names]).'.',
            default => '',
        };

        return new PushText(__("mail.{$kind}_title"), trim(__("mail.{$kind}_body", [
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, null),
            'room' => $this->session->place()->name,
        ]).' '.$after), $this->page, note: $this->note);
    }

    public function content(): Content
    {
        $kind = $this->teaching ? 'teaching' : 'not_teaching';
        $names = $this->session->teacherLabel();

        return new Content(markdown: 'mail.teacher-for-date', with: [
            'school' => MailText::school(),
            'title' => __("mail.{$kind}_title"),
            'body' => __("mail.{$kind}_body", [
                'class' => MailText::text($this->session->danceClass->title()),
                'when' => MailDates::when($this->session, $this->locale),
                'room' => MailText::text($this->session->place()->name),
            ]),
            'names' => $this->teaching || $names === null ? null : MailText::text($names),
            // Not 'note': a public property of the same name would win over it.
            'noteText' => MailText::note($this->note),
            'after' => $this->teaching ? __('mail.teaching_after') : null,
            'url' => MailText::appUrl($this->page),
        ]);
    }
}
