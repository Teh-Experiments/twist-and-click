<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\ClassSession;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student that the school put them in a class for one day, to fill a missing role. */
class CoveringForSchool extends Mailable implements GoesToPhones
{
    use SerializesModels;

    public function __construct(public readonly ClassSession $session, public readonly string $role) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.covering_subject', [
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
        return 'covering';
    }

    public function toPush(): PushText
    {
        return new PushText(__('mail.covering_title'), __('mail.covering_body', [
            'role' => __('spots.roles.'.$this->role),
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, null),
            'room' => $this->session->place()->name,
        ]).' '.__('mail.covering_cannot'), 'student/spots');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.covering-for-school', with: [
            'school' => MailText::school(),
            'class' => MailText::text($this->session->danceClass->title()),
            'when' => MailDates::when($this->session, $this->locale),
            'room' => MailText::text($this->session->place()->name),
            // Not 'role': the public property of that name would win over it.
            'roleName' => __('spots.roles.'.$this->role),
            'url' => MailText::appUrl('student/spots'),
        ]);
    }
}
