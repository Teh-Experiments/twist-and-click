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
use App\Support\Push\OpensPage;
use App\Support\Push\PushText;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a student or a teacher which of their classes a holiday cancels, all in one email. */
class HolidayClosed extends Mailable implements GoesToPhones, LooksAgain
{
    use OpensPage, SerializesModels;

    /** Dates listed; a long summer closure says how many more there are. */
    private const LISTED = 20;

    /**
     * The holiday's name and days as they were when it was sent, so removing
     * it a minute later does not break an email on its way.
     *
     * @param  list<int>  $sessionIds  their class dates in the holiday
     */
    public function __construct(
        public readonly string $holiday,
        public readonly string $firstDay,
        public readonly string $lastDay,
        public readonly array $sessionIds,
        public readonly bool $forTeacher = false,
    ) {}

    /** Nothing to say once all those dates are gone, or back on. */
    public function asItStands(User $to): ?Mailable
    {
        return $this->sessions()->exists() ? $this : null;
    }

    /** @return Builder<ClassSession> those of the dates still cancelled */
    private function sessions(): Builder
    {
        return ClassSession::query()->whereIn('id', $this->sessionIds)->where('status', SessionStatus::Cancelled);
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.holiday_subject', ['holiday' => $this->holiday, 'dates' => $this->dates()]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'cancellation';
    }

    public function toPush(): PushText
    {
        return new PushText(
            __('mail.holiday_title'),
            __('mail.holiday_body', ['holiday' => $this->holiday, 'dates' => $this->dates()]),
            $this->page,
            PushText::classes($this->sessions()->with(['danceClass.discipline', 'danceClass.level'])->orderBy('starts_at')->get()),
        );
    }

    public function content(): Content
    {
        $sessions = $this->sessions()->with(['danceClass.discipline', 'danceClass.level'])->orderBy('starts_at')->get();

        return new Content(markdown: 'mail.holiday-closed', with: [
            'school' => MailText::school(),
            'name' => MailText::text($this->holiday),
            'dates' => $this->dates(),
            'classes' => $sessions->take(self::LISTED)->map(fn (ClassSession $s) => [
                'class' => MailText::text($s->danceClass->title()),
                'when' => MailDates::when($s, $this->locale),
            ])->all(),
            'more' => max(0, $sessions->count() - self::LISTED),
            'url' => MailText::appUrl($this->page),
        ]);
    }

    /** "24 December – 6 January", or one day. */
    private function dates(): string
    {
        $day = fn (string $date) => MailDates::day($date, $this->locale, 'D MMMM');

        return $this->firstDay === $this->lastDay ? $day($this->firstDay) : $day($this->firstDay).' – '.$day($this->lastDay);
    }
}
