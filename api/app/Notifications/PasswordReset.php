<?php

namespace App\Notifications;

use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * The link to choose a new password, in the person's language (or the
 * school's) and signed by the school. Laravel's own is written in English.
 */
class PasswordReset extends ResetPassword
{
    /** @param  User  $notifiable */
    public function toMail($notifiable): MailMessage
    {
        $school = Setting::schoolName();

        return (new MailMessage)
            ->subject(__('mail.reset_subject', ['school' => $school]))
            ->greeting(__('invitation.greeting', ['name' => SchoolMail::text($notifiable->name)]))
            ->line(__('mail.reset_body', ['school' => SchoolMail::text($school)]))
            ->action(__('mail.reset_action'), $this->resetUrl($notifiable))
            ->line(trans_choice('mail.reset_expiry', (int) config('auth.passwords.users.expire', 60)))
            ->line(__('mail.reset_not_you'))
            ->salutation(SchoolMail::text($school));
    }
}
