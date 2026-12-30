<?php

namespace App\Mail;

use App\Models\Setting;
use App\Support\Mail\MailDates;
use App\Support\Mail\MailText;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Tells every manager that a copy of the database was downloaded, the
 * school's email account was changed or a manager was added or let back in,
 * with who, when and from where.
 */
class SecurityNotice extends Mailable
{
    public readonly string $at;

    public function __construct(
        public readonly string $action,
        public readonly ?string $by,
        public readonly ?string $detail,
        public readonly ?string $ip,
    ) {
        $timezone = app(SchoolClock::class)->timezone();
        $this->at = CarbonImmutable::now($timezone)->format('Y-m-d H:i');
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __("mail.security_{$this->action}_subject", ['school' => Setting::schoolName()]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.security-notice', with: [
            'school' => MailText::school(),
            'what' => __("mail.security_{$this->action}"),
            // Who was added; the other actions say enough by themselves.
            'whom' => str_starts_with($this->action, 'manager_') && $this->detail !== null ? MailText::text($this->detail) : null,
            // Not 'by' or 'ip': the public properties of those names would win over them.
            'who' => MailText::text($this->by ?? '?'),
            'from' => MailText::text($this->ip ?? '?'),
            'when' => MailDates::day($this->at, $this->locale, 'D MMMM YYYY, HH:mm'),
        ]);
    }
}
