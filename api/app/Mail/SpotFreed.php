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

/**
 * Tells a student that the spot they had in a class for one day is no longer
 * theirs, so they are not expected: the school freed it, or a change of its
 * classes gave them another one at that hour.
 */
class SpotFreed extends Mailable implements GoesToPhones
{
    use SerializesModels;

    /** @param  bool  $busy  they have another class at that hour now */
    public function __construct(public readonly ClassSession $session, public readonly bool $busy = false) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.spot_freed_subject', [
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
        return 'spot_freed';
    }

    public function toPush(): PushText
    {
        return new PushText(__($this->key('title')), __($this->key('body'), [
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, null),
        ]).' '.__('mail.spot_freed_wrong'), 'student/spots');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.spot-freed', with: [
            'school' => MailText::school(),
            'title' => __($this->key('title')),
            'body' => $this->key('body'),
            'class' => MailText::text($this->session->danceClass->title()),
            'when' => MailDates::when($this->session, $this->locale),
            'url' => MailText::appUrl('student/spots'),
        ]);
    }

    private function key(string $part): string
    {
        return 'mail.'.($this->busy ? 'spot_busy_' : 'spot_freed_').$part;
    }
}
