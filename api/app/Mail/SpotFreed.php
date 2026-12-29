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

/**
 * Tells a student that the spot they had in a class for one day is no longer
 * theirs, so they are not expected: the school freed it, or a change of its
 * classes gave them another one at that hour.
 */
class SpotFreed extends Mailable implements GoesToPhones
{
    use SerializesModels;

    /** Has a default outside the constructor, for emails that were waiting since before there was one. */
    public bool $busy = false;

    public function __construct(public readonly ClassSession $session) {}

    /** They have another class at that hour now. */
    public function busy(): static
    {
        $this->busy = true;

        return $this;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.spot_freed_subject', [
            'class' => $this->session->danceClass->title(),
            'date' => SchoolMail::when($this->session, $this->locale),
        ]));
    }

    public function toPush(): PushText
    {
        return new PushText(__($this->key('title')), __($this->key('body'), [
            'class' => $this->session->danceClass->title(),
            'when' => SchoolMail::when($this->session, null),
        ]).' '.__('mail.spot_freed_wrong'), 'student/spots');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.spot-freed', with: [
            'school' => SchoolMail::school(),
            'title' => __($this->key('title')),
            'body' => $this->key('body'),
            'class' => SchoolMail::text($this->session->danceClass->title()),
            'when' => SchoolMail::when($this->session, $this->locale),
            'url' => SchoolMail::appUrl('student/spots'),
        ]);
    }

    private function key(string $part): string
    {
        return 'mail.'.($this->busy ? 'spot_busy_' : 'spot_freed_').$part;
    }
}
