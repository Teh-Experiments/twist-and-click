<?php

namespace App\Support\Mail;

use App\Models\Setting;
use App\Models\User;
use App\Notifications\Invitation;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;

/**
 * Sends invitation emails with a link to set a first password: one at once,
 * so the manager sees if it failed, or many through the outbox.
 */
class Invitations
{
    public function __construct(private readonly Outbox $outbox) {}

    /** A new link; the one sent before stops working. One at a time, or two at once would clash. */
    private function token(User $user): string
    {
        return DB::transaction(function () use ($user) {
            User::lock($user->id);

            return Password::broker('invites')->createToken($user);
        }, attempts: 3);
    }

    /** Puts the invitation in the outbox; it leaves within minutes. Asked for twice at once, one is enough. */
    public function queue(User $user): void
    {
        DB::transaction(function () use ($user) {
            User::lock($user->id);
            if (! $user->refresh()->invited_at?->isAfter(now()->subMinute())) {
                $this->add($user);
            }
        }, attempts: 3);
    }

    private function add(User $user): void
    {
        $token = $this->token($user);
        $this->outbox->add($user, new Invitation($token), 'invitation');
        $user->forceFill(['invited_at' => now()])->save();
    }

    /**
     * What the "Invite" button of a student, teacher or manager does.
     *
     * @return array{invitation_sent: true}
     */
    public function again(User $user): array
    {
        abort_unless($user->active, 422, __('students.inactive'));
        abort_unless($this->send($user), 503, __('students.mail_failed'));

        return ['invitation_sent' => true];
    }

    /**
     * @return bool false when the email could not be sent (usually: email not configured yet)
     */
    public function send(User $user): bool
    {
        $token = $this->token($user);

        try {
            $invitation = (new Invitation($token))->locale(SchoolMail::localeOf($user));
            $user->notify($invitation);
        } catch (TransportExceptionInterface $e) {
            report($e);

            return false;
        }

        $user->forceFill(['invited_at' => now()])->save();
        $this->outbox->sentAlone($user, $invitation, 'invitation');
        // It left, so the school's account works, as after a test email.
        if (SchoolMail::configured() && Setting::loaded()?->mail_tested_at === null) {
            Setting::current()->update(['mail_tested_at' => now()]);
        }

        return true;
    }
}
