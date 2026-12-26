<?php

namespace App\Mail;

use App\Models\Setting;
use App\Support\Mail\SchoolMail;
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
        $timezone = Setting::loaded()?->timezone ?: config('app.timezone');
        $this->at = CarbonImmutable::now($timezone)->format('Y-m-d H:i');
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __("mail.security_{$this->action}_subject", ['school' => Setting::schoolName()]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.security-notice', with: [
            'school' => SchoolMail::school(),
            'what' => __("mail.security_{$this->action}"),
            // Who was added; the other actions say enough by themselves.
            'whom' => str_starts_with($this->action, 'manager_') && $this->detail !== null ? SchoolMail::text($this->detail) : null,
            // Not 'by' or 'ip': the public properties of those names would win over them.
            'who' => SchoolMail::text($this->by ?? '?'),
            'from' => SchoolMail::text($this->ip ?? '?'),
            'when' => SchoolMail::day($this->at, $this->locale, 'D MMMM YYYY, HH:mm'),
        ]);
    }
}
