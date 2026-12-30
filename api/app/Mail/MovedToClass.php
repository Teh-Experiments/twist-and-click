<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Support\Enrolment\FirstClass;
use App\Support\Mail\SchoolMail;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student that the school moved them from one class to another, and when the new one is. */
class MovedToClass extends Mailable implements GoesToPhones
{
    use SerializesModels;

    /** @param  Enrolment  $enrolment  the new one */
    public function __construct(public readonly Enrolment $enrolment, public readonly DanceClass $left) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.moved_to_subject', ['class' => $this->enrolment->danceClass->title()]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'class_move';
    }

    public function toPush(): PushText
    {
        $lines = app(FirstClass::class)->lines($this->enrolment, null, plain: true);

        return new PushText(
            __('mail.moved_to_title'),
            __('mail.moved_to_body', ['old' => $this->left->title(), 'class' => $this->enrolment->danceClass->title()]),
            'student/classes',
            array_map(fn (string $label, string $text) => __($label).' '.$text, array_keys($lines), $lines),
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.moved-to-class', with: [
            'school' => SchoolMail::school(),
            'class' => SchoolMail::text($this->enrolment->danceClass->title()),
            'old' => SchoolMail::text($this->left->title()),
            'lines' => app(FirstClass::class)->lines($this->enrolment, $this->locale),
            'url' => SchoolMail::appUrl('student/classes'),
        ]);
    }
}
