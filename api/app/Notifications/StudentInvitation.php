<?php

namespace App\Notifications;

use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Push\PushDevices;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Welcome email for a new student (or manager), with a link to create their
 * password. Written in their language, or the school's.
 */
class StudentInvitation extends Notification
{
    public function __construct(private readonly string $token) {}

    /** @return list<string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(User $notifiable): MailMessage
    {
        $school = Setting::schoolName();
        $url = rtrim(config('app.url'), '/').'/reset-password?'.http_build_query([
            'token' => $this->token,
            'email' => $notifiable->email,
            'welcome' => 1,
        ]);

        $message = (new MailMessage)
            ->subject(__('invitation.subject', ['school' => $school]))
            ->greeting(__('invitation.greeting', ['name' => SchoolMail::text($notifiable->name)]))
            ->line(__(match (true) {
                $notifiable->isManager() => 'invitation.intro_manager',
                $notifiable->isTeacher() => 'invitation.intro_teacher',
                default => 'invitation.intro',
            }, ['school' => SchoolMail::text($school)]))
            ->action(__('invitation.action'), $url)
            ->line(__('invitation.expiry'))
            ->salutation(SchoolMail::text($school));

        // A manager has a school to set up first.
        return PushDevices::enabled() && ! $notifiable->isManager() ? $message->line(__('invitation.phone')) : $message;
    }
}
