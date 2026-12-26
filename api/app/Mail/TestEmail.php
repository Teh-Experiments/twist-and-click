<?php

namespace App\Mail;

use App\Models\Setting;
use App\Support\Mail\SchoolMail;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Sent from Settings to check that the school's email settings work. */
class TestEmail extends Mailable
{
    public function envelope(): Envelope
    {
        return new Envelope(subject: __('system.test_email_subject', ['school' => Setting::schoolName()]));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.test-email', with: ['school' => SchoolMail::school()]);
    }
}
