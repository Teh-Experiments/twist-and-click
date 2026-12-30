<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Enums\PartnerRequestStatus;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Enrolment\FirstClass;
use App\Support\Mail\LooksAgain;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Partners\StillComing;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * News about a student's partner in a class: "absent", "back", "away" (not
 * coming to several dates), "paused" (away from one day to another),
 * "unpaused" (there after all, from a day on), "asked" (someone wants to be
 * linked with them), "withdrawn" (not any more), "rejected" (the school said
 * no), "declined" (the partner said no), "linked" (the school did it) or
 * "left" (not in the class any more, so they go on there alone).
 */
class PartnerNews extends Mailable implements GoesToPhones, LooksAgain
{
    use SerializesModels;

    /** Of "back" and "unpaused": who is coming after all, and the last day this is about. */
    public ?int $studentId = null;

    public ?string $until = null;

    /** Of "asked": the request, while it waits for their answer. */
    public ?int $requestId = null;

    /** Of "linked": their place in the class, and the first day with the partner. */
    public ?Enrolment $enrolment = null;

    public ?string $together = null;

    /** @param  list<string>  $dates  of "away" */
    public function __construct(
        public readonly string $news,
        public readonly string $name,
        public readonly DanceClass $class,
        public readonly ?ClassSession $session = null,
        public readonly ?string $term = null,
        public readonly ?string $awayFrom = null,
        public readonly ?string $awayUntil = null,
        public readonly array $dates = [],
    ) {}

    /** Who is coming after all, on a day from the session's to this one: looked at again when the email leaves. */
    public function coming(User $student, string $until): static
    {
        $this->studentId = $student->id;
        $this->until = $until;

        return $this;
    }

    /** In this class, from this day on. */
    public function starting(?Enrolment $enrolment, CarbonImmutable $together): static
    {
        $this->enrolment = $enrolment;
        $this->together = $together->toDateString();

        return $this;
    }

    public function about(?PartnerRequest $request): static
    {
        $this->requestId = $request?->id;

        return $this;
    }

    public function asItStands(User $to): ?Mailable
    {
        if ($this->requestId !== null) {
            return PartnerRequest::query()->whereKey($this->requestId)->where('status', PartnerRequestStatus::Pending)->exists() ? $this : null;
        }
        if ($this->studentId === null || $this->until === null || $this->session === null) {
            return $this;
        }
        $first = app(StillComing::class)->firstClass($this->studentId, $to, $this->session, $this->until);
        if ($first === null || $first->is($this->session)) {
            return $first ? $this : null;
        }
        // The first of the days is lost, and there are others.
        $news = new self($this->news, $this->name, $this->class, $first, $this->term, $this->awayFrom, $this->awayUntil, $this->dates);
        [$news->studentId, $news->until] = [$this->studentId, $this->until];

        return $news;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __("mail.partner_{$this->news}_subject", ['name' => MailText::line($this->name)] + $this->facts()));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Partner;
    }

    public static function noticeKind(): string
    {
        return 'partner';
    }

    public function toPush(): PushText
    {
        $facts = ['name' => MailText::line($this->name)] + $this->facts();
        $lines = $this->togetherLines(plain: true);

        return new PushText(
            __("mail.partner_{$this->news}_title", $facts),
            implode(' ', array_filter([__('mail.'.$this->bodyKey(), $facts), $this->after($facts)])),
            'student',
            array_map(fn (string $label, string $text) => __($label).' '.$text, array_keys($lines), $lines),
            person: $this->name,
        );
    }

    public function content(): Content
    {
        $facts = array_map(fn (string $fact) => MailText::text($fact), ['name' => $this->name] + $this->facts());

        return new Content(markdown: 'mail.partner-news', with: [
            'school' => MailText::school(),
            'title' => __("mail.partner_{$this->news}_title", $facts),
            'body' => __('mail.'.$this->bodyKey(), $facts),
            'after' => $this->after($facts),
            'lines' => $this->togetherLines(),
            'url' => MailText::appUrl('student'),
        ]);
    }

    /** Away with no date to come back, or with one. */
    private function bodyKey(): string
    {
        return $this->news === 'paused' && $this->awayUntil === null ? 'partner_paused_open_body' : "partner_{$this->news}_body";
    }

    /** @param  array<string, string>  $facts */
    private function after(array $facts): ?string
    {
        return match (true) {
            $this->news === 'absent' => $this->whatNow(),
            // Another pause of theirs still stands.
            $this->news === 'unpaused' && $this->awayFrom !== null => (string) __($this->awayUntil === null ? 'mail.partner_still_away_open' : 'mail.partner_still_away', $facts),
            default => null,
        };
    }

    /** @return array<string, string> of "linked": when and where they dance together */
    private function togetherLines(bool $plain = false): array
    {
        return $this->enrolment && $this->together
            ? app(FirstClass::class)->lines($this->enrolment, $this->locale, CarbonImmutable::parse($this->together), $plain) : [];
    }

    /** They are still expected; until when a notice of their own is in time. */
    private function whatNow(): string
    {
        $absences = app(Absences::class);

        return $this->session && ! $absences->isPastDeadline($this->session)
            ? __('mail.partner_absent_expected', ['deadline' => $this->moment($absences->deadline($this->session))])
            : __('mail.partner_absent_expected_late');
    }

    /** @return array<string, string> */
    private function facts(): array
    {
        $day = fn (?string $date) => $date === null ? '' : MailDates::day($date, $this->locale, 'D MMMM');

        return [
            'class' => $this->class->title(),
            'when' => $this->session ? MailDates::when($this->session, $this->locale) : '',
            'term' => (string) $this->term,
            'from' => $day($this->awayFrom),
            'until' => $day($this->awayUntil),
            'dates' => collect($this->dates)->map($day)->join(', ', ' '.__('mail.and').' '),
        ];
    }

    private function moment(CarbonImmutable $at): string
    {
        return MailDates::day($at->setTimezone(app(SchoolClock::class)->timezone()), $this->locale, 'dddd D MMMM, HH:mm');
    }
}
