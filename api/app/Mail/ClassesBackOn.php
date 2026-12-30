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
use App\Support\Push\Notices;
use App\Support\Push\OpensPage;
use App\Support\Push\PushText;
use Carbon\CarbonImmutable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Collection;

/**
 * Tells a student (or a teacher of the class) that classes that were cancelled
 * take place after all: one a manager put back on, with their note, or those of
 * a holiday that is no longer one, all in one email.
 */
class ClassesBackOn extends Mailable implements GoesToPhones, LooksAgain
{
    use OpensPage, SerializesModels;

    /** Dates listed; a long closure says how many more there are. */
    private const LISTED = 20;

    /**
     * When and where each was when it was put back on, by session id: a date
     * that moves meanwhile has news of its own.
     *
     * @var array<int, array{at: string, room: string}>
     */
    public array $held = [];

    /** The notice that they were off, when it may have been leaving at that moment. */
    public ?int $cancelled = null;

    /** @param  list<int>  $sessionIds  their class dates that are back on */
    public function __construct(
        public readonly array $sessionIds,
        public readonly ?string $note = null,
        public readonly bool $forTeacher = false,
    ) {}

    /** @param  iterable<ClassSession>  $sessions */
    public function heldAt(iterable $sessions): static
    {
        foreach ($sessions as $s) {
            $this->held[$s->id] = ['at' => $s->starts_at->toIso8601String(), 'room' => $s->place()->name];
        }

        return $this;
    }

    public function after(?int $cancelled): static
    {
        $this->cancelled = $cancelled;

        return $this;
    }

    /** Nothing to say once all of them are off again, or gone, or to someone who was never told that they were off. */
    public function asItStands(User $to): ?Mailable
    {
        return $this->sessions()->isEmpty() || ($this->cancelled !== null && ! Notices::reached($this->cancelled)) ? null : $this;
    }

    public function envelope(): Envelope
    {
        $sessions = $this->sessions();

        return new Envelope(subject: $sessions->count() === 1
            ? __('mail.back_on_subject', [
                'class' => $sessions[0]->danceClass->title(),
                'date' => MailDates::when($sessions[0], $this->locale),
            ])
            : __('mail.back_on_subject_many'));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'back_on';
    }

    public function toPush(): PushText
    {
        $sessions = $this->sessions();
        $facts = fn (ClassSession $s) => ['class' => $s->danceClass->title(), 'when' => MailDates::when($s, null), 'room' => $this->roomOf($s)];

        return new PushText(
            trans_choice('mail.back_on_title', $sessions->count()),
            $sessions->count() === 1 ? __($this->forTeacher ? 'mail.back_on_body_teacher' : 'mail.back_on_body', $facts($sessions[0])) : __('mail.back_on_body_many'),
            $this->page,
            $sessions->count() === 1 ? [] : PushText::classes($sessions),
            $this->note,
        );
    }

    public function content(): Content
    {
        $sessions = $this->sessions();

        return new Content(markdown: 'mail.classes-back-on', with: [
            'school' => MailText::school(),
            'classes' => $sessions->take(self::LISTED)->map(fn (ClassSession $s) => [
                'class' => MailText::text($s->danceClass->title()),
                'when' => MailDates::when($s, $this->locale),
                'room' => MailText::text($this->roomOf($s)),
            ])->all(),
            'more' => max(0, $sessions->count() - self::LISTED),
            // Not 'note': a public property of the same name would win over it.
            'noteText' => MailText::note($this->note),
            'teaching' => $this->forTeacher,
            'url' => MailText::appUrl($this->page),
        ]);
    }

    /** @return Collection<int, ClassSession> */
    private function sessions(): Collection
    {
        return ClassSession::query()->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'room'])
            ->whereIn('id', $this->sessionIds)->where('status', SessionStatus::Scheduled)->orderBy('starts_at')->get()->toBase()
            ->each(function (ClassSession $s) {
                if (isset($this->held[$s->id])) {
                    $s->starts_at = CarbonImmutable::parse($this->held[$s->id]['at']);
                }
            });
    }

    private function roomOf(ClassSession $session): string
    {
        return $this->held[$session->id]['room'] ?? $session->place()->name;
    }
}
