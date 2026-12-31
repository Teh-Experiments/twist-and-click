<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\User;
use App\Support\Mail\LooksAgain;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use App\Support\Schedule\ScheduleChangeNotices;
use Carbon\CarbonImmutable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells a teacher that a weekly class is theirs from now on, or not any more. */
class TeacherForClass extends Mailable implements GoesToPhones, LooksAgain
{
    use SerializesModels;

    public function __construct(public readonly DanceClass $class, public readonly bool $teaching) {}

    /** Nothing to say when it was changed back meanwhile. */
    public function asItStands(User $to): ?Mailable
    {
        return $this->class->active && $this->class->teachers()->whereKey($to->id)->exists() === $this->teaching ? $this : null;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __("mail.{$this->kind()}_subject", ['class' => $this->class->title()]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Classes;
    }

    public static function noticeKind(): string
    {
        return 'teacher_change';
    }

    public function toPush(): PushText
    {
        return new PushText(
            __("mail.{$this->kind()}_title"),
            trim(__("mail.{$this->kind()}_body", ['class' => $this->class->title()]).' '
                .collect($this->lines(plain: true))->map(fn (string $text, string $label) => __($label).' '.$text.'.')->join(' ')),
            'teacher',
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.teacher-for-class', with: [
            'school' => MailText::school(),
            'title' => __("mail.{$this->kind()}_title"),
            'body' => __("mail.{$this->kind()}_body", ['class' => MailText::text($this->class->title())]),
            'lines' => $this->lines(),
            'url' => MailText::appUrl('teacher'),
        ]);
    }

    private function kind(): string
    {
        return $this->teaching ? 'class_yours' : 'class_not_yours';
    }

    /** @return array<string, string> when and where it is, their first date and the change waiting for its day, if any; each text by the key of its label */
    private function lines(bool $plain = false): array
    {
        if (! $this->teaching) {
            return [];
        }
        $first = ClassSession::query()->where('dance_class_id', $this->class->id)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '>', CarbonImmutable::now())->doesntHave('ownTeachers')->whereNull('own_teacher_name')->orderBy('starts_at')->first();
        $change = $this->class->scheduleChange;

        return array_filter([
            'mail.schedule_when' => MailDates::times(ScheduleChangeNotices::times($this->class), $this->locale, $plain),
            'mail.first_class' => $first ? MailDates::when($first, $this->locale) : null,
            'mail.class_yours_change' => $change ? (string) __('mail.class_yours_from', [
                'date' => MailDates::day($change->from_date, $this->locale, 'D MMMM'),
                'times' => MailDates::times(ScheduleChangeNotices::times($change), $this->locale, $plain),
            ]) : null,
        ]);
    }
}
