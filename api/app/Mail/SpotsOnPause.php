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
use Illuminate\Support\Collection;

/** Tells a student that the open spots they had taken are free again, because the school put them on a pause on those dates. */
class SpotsOnPause extends Mailable implements GoesToPhones
{
    use SerializesModels;

    /** @param  list<int>  $sessionIds  the class dates whose spot they lose */
    public function __construct(public readonly array $sessionIds) {}

    public function envelope(): Envelope
    {
        $sessions = $this->sessions();

        return new Envelope(subject: $sessions->count() === 1
            ? __('mail.pause_spot_subject', ['class' => $sessions[0]->danceClass->title()])
            : __('mail.pause_spots_subject'));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'pause_spots';
    }

    public function toPush(): PushText
    {
        $sessions = $this->sessions();

        return new PushText(__($sessions->count() === 1 ? 'mail.pause_spot_title' : 'mail.pause_spots_title'), __('mail.pause_spots_body'), 'student', PushText::classes($sessions));
    }

    public function content(): Content
    {
        $sessions = $this->sessions();

        return new Content(markdown: 'mail.spots-on-pause', with: [
            'school' => MailText::school(),
            'title' => __($sessions->count() === 1 ? 'mail.pause_spot_title' : 'mail.pause_spots_title'),
            'classes' => $sessions->map(fn (ClassSession $s) => [
                'class' => MailText::text($s->danceClass->title()),
                'when' => MailDates::when($s, $this->locale),
            ])->all(),
            'url' => MailText::appUrl('student'),
        ]);
    }

    /** @return Collection<int, ClassSession> */
    private function sessions(): Collection
    {
        return ClassSession::query()->with(['danceClass.discipline', 'danceClass.level'])
            ->whereIn('id', $this->sessionIds)->orderBy('starts_at')->get()->toBase();
    }
}
