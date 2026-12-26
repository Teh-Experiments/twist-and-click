<?php

namespace App\Mail;

use App\Models\Setting;
use App\Support\Mail\SchoolMail;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Tells the owner of an account that someone typed their password and then
 * several wrong codes, so the password is probably known to someone else.
 */
class TwoFactorBlocked extends Mailable
{
    public function __construct(public readonly ?string $ip) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.two_factor_blocked_subject', ['school' => Setting::schoolName()]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.two-factor-blocked', with: [
            'school' => SchoolMail::school(),
            'from' => SchoolMail::text($this->ip ?? '?'),
            'url' => SchoolMail::appUrl('login'),
        ]);
    }
}
