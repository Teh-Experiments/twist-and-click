<?php

namespace App\Mail;

use App\Models\ClassSession;
use App\Support\Mail\SchoolMail;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student that the school freed the spot they had in a class for one day, so they are not expected. */
class SpotFreed extends Mailable implements GoesToPhones
{
    use SerializesModels;

    public function __construct(public readonly ClassSession $session) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.spot_freed_subject', [
            'class' => $this->session->danceClass->title(),
            'date' => SchoolMail::when($this->session, $this->locale),
        ]));
    }

    public function toPush(): PushText
    {
        return new PushText(__('mail.spot_freed_title'), __('mail.spot_freed_body', [
            'class' => $this->session->danceClass->title(),
            'when' => SchoolMail::when($this->session, null),
        ]).' '.__('mail.spot_freed_wrong'), 'student/spots');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.spot-freed', with: [
            'school' => SchoolMail::school(),
            'class' => SchoolMail::text($this->session->danceClass->title()),
            'when' => SchoolMail::when($this->session, $this->locale),
            'url' => SchoolMail::appUrl('student/spots'),
        ]);
    }
}
