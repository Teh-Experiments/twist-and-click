<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\Enrolment;
use App\Support\Enrolment\FirstClass;
use App\Support\Mail\SchoolMail;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student on a class's waiting list that the school has given them a place, and when their first class is. */
class PlaceGiven extends Mailable implements GoesToPhones
{
    use SerializesModels;

    public function __construct(public readonly Enrolment $enrolment) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.place_given_subject', ['class' => $this->enrolment->danceClass->title()]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'waitlist_place';
    }

    public function toPush(): PushText
    {
        $lines = app(FirstClass::class)->lines($this->enrolment, null, plain: true);

        return new PushText(
            __('mail.place_given_title'),
            __('mail.place_given_body', ['class' => $this->enrolment->danceClass->title()]),
            'student/classes',
            array_map(fn (string $label, string $text) => __($label).' '.$text, array_keys($lines), $lines),
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.place-given', with: [
            'school' => SchoolMail::school(),
            'class' => SchoolMail::text($this->enrolment->danceClass->title()),
            'lines' => app(FirstClass::class)->lines($this->enrolment, $this->locale),
            'url' => SchoolMail::appUrl('student/classes'),
        ]);
    }
}
