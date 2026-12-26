<?php

namespace App\Mail;

use App\Models\Setting;
use App\Support\Mail\SchoolMail;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Sent to the old address when an account's email changes, so that someone
 * who took over a session cannot quietly move the account to their own mail.
 */
class EmailChanged extends Mailable
{
    public function __construct(public readonly string $newEmail) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.email_changed_subject', ['school' => Setting::schoolName()]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.email-changed', with: [
            'school' => SchoolMail::school(),
            // Shown as text: a link here would be a gift to phishers.
            'masked' => SchoolMail::text(self::mask($this->newEmail)),
        ]);
    }

    /** "ana@example.com" as "a…@example.com". */
    public static function mask(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');

        return mb_substr($local, 0, 1).'…@'.$domain;
    }
}
