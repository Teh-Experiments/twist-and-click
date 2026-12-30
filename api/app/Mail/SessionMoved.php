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

/** Tells a student (or a teacher of the class) that one date of a class has another time or room, with the manager's note. */
class SessionMoved extends Mailable implements GoesToPhones
{
    use OpensPage, SerializesModels;

    /**
     * @param  array{start: string, end: string, room: string}  $before
     * @param  array{start: string, end: string, room: string}  $after
     */
    public function __construct(
        public readonly ClassSession $session,
        public readonly array $before,
        public readonly array $after,
        public readonly ?string $note,
        public readonly bool $forTeacher = false,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.moved_subject', ['class' => $this->session->danceClass->title(), 'date' => $this->day()]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'date_change';
    }

    public function toPush(): PushText
    {
        return new PushText(
            __('mail.moved_title'),
            __('mail.moved_body', ['class' => $this->session->danceClass->title(), 'date' => $this->day()])
                .' '.__('mail.schedule_now')." {$this->after['start']}–{$this->after['end']} ({$this->after['room']}).",
            $this->page,
            note: $this->note,
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.session-moved', with: [
            'school' => MailText::school(),
            'class' => MailText::text($this->session->danceClass->title()),
            'date' => $this->day(),
            'old' => $this->times($this->before),
            'new' => $this->times($this->after),
            // Not 'note': a public property of the same name would win over it.
            'noteText' => MailText::note($this->note),
            'url' => MailText::appUrl($this->page),
        ]);
    }

    private function day(): string
    {
        return MailDates::day($this->session->date, $this->locale);
    }

    /** @param  array{start: string, end: string, room: string}  $times */
    private function times(array $times): string
    {
        return $times['start'].'–'.$times['end'].' ('.MailText::text($times['room']).')';
    }
}
