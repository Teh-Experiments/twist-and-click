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

/** Tells a student that a spot they can take opened in a class they chose to hear about. */
class SpotOpened extends Mailable implements GoesToPhones
{
    use SerializesModels;

    public function __construct(public readonly ClassSession $session, public readonly string $role) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.spot_subject', [
            'class' => $this->session->danceClass->title(),
            'date' => MailDates::when($this->session, $this->locale),
        ]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Spots;
    }

    public static function noticeKind(): string
    {
        return 'open_spot';
    }

    public function toPush(): PushText
    {
        return new PushText(__('mail.spot_title'), __('mail.spot_body', [
            'role' => __('spots.roles.'.$this->role),
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, $this->locale),
            'room' => $this->session->place()->name,
            // The page says so when someone else was faster.
        ]), 'student/spots?session='.$this->session->id);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.spot-opened', with: [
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
