<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\User;
use App\Support\Mail\LooksAgain;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Push\GoesToPhones;
use App\Support\Push\OpensPage;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student (or a teacher of the class) that one of their classes is cancelled, with the manager's note. */
class SessionCancelled extends Mailable implements GoesToPhones, LooksAgain
{
    use OpensPage, SerializesModels;

    public function __construct(public readonly ClassSession $session, public readonly ?string $note, public readonly bool $forTeacher = false) {}

    /** Nothing to say once the class is back on. */
    public function asItStands(User $to): ?Mailable
    {
        return $this->session->status === SessionStatus::Cancelled ? $this : null;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.cancelled_subject', [
            'class' => $this->session->danceClass->title(),
            'date' => MailDates::when($this->session, $this->locale),
        ]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'cancellation';
    }

    public function toPush(): PushText
    {
        return new PushText(__('mail.cancelled_title'), __($this->forTeacher ? 'mail.cancelled_body_teacher' : 'mail.cancelled_body', [
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, null),
            'room' => $this->session->place()->name,
        ]), $this->page, note: $this->note);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.session-cancelled', with: [
            'school' => MailText::school(),
            'class' => MailText::text($this->session->danceClass->title()),
            'when' => MailDates::when($this->session, $this->locale),
            'room' => MailText::text($this->session->place()->name),
            // Not 'note': a public property of the same name would win over it.
            'noteText' => MailText::note($this->note),
            'teaching' => $this->forTeacher,
            'url' => MailText::appUrl($this->page),
        ]);
    }
}
