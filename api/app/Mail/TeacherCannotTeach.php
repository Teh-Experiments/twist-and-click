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
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a manager that a teacher can't teach one date of their class, or that they can after all. */
class TeacherCannotTeach extends Mailable implements GoesToPhones, LooksAgain
{
    use SerializesModels;

    public function __construct(
        public readonly ClassSession $session,
        public readonly string $teacher,
        public readonly ?string $note,
        public readonly bool $back = false,
    ) {}

    /** Nothing to sort out once the class is cancelled. */
    public function asItStands(User $to): ?Mailable
    {
        return $this->session->status === SessionStatus::Scheduled ? $this : null;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __($this->back ? 'mail.teacher_back_subject' : 'mail.teacher_away_subject', [
            'name' => $this->teacher,
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, $this->locale),
        ]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Teachers;
    }

    public static function noticeKind(): string
    {
        return 'teacher_away';
    }

    public function toPush(): PushText
    {
        $kind = $this->back ? 'back' : 'away';

        return new PushText(__("mail.teacher_{$kind}_title"), __("mail.teacher_{$kind}_body", [
            'name' => $this->teacher,
            'class' => $this->session->danceClass->title(),
            'when' => MailDates::when($this->session, null),
            'room' => $this->session->place()->name,
        ]).($this->back ? '' : ' '.__('mail.teacher_away_after')), 'manager/sessions/'.$this->session->id, note: $this->note, noteOnPage: true);
    }

    public function content(): Content
    {
        $kind = $this->back ? 'back' : 'away';

        return new Content(markdown: 'mail.teacher-cannot-teach', with: [
            'school' => MailText::school(),
            'title' => __("mail.teacher_{$kind}_title"),
            'body' => __("mail.teacher_{$kind}_body", [
                'name' => MailText::text($this->teacher),
                'class' => MailText::text($this->session->danceClass->title()),
                'when' => MailDates::when($this->session, $this->locale),
                'room' => MailText::text($this->session->place()->name),
            ]),
            // Not 'note': a public property of the same name would win over it.
            'noteText' => MailText::note($this->note),
            'after' => $this->back ? null : __('mail.teacher_away_after'),
            'url' => MailText::appUrl('manager/sessions/'.$this->session->id),
        ]);
    }
}
