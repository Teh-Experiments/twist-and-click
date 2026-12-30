<?php

namespace App\Support\Mail;

use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\Crypt;
use Throwable;

/** A message in the tables where emails (Outbox) and notifications (PushQueue) wait for their turn. */
class SealedMessage
{
    /**
     * As it waits in the table: encrypted with the app's key, because
     * a reset or invitation email carries its link, which lets in whoever reads it.
     */
    public static function seal(Mailable|Notification $message): string
    {
        return Crypt::encryptString(serialize($message));
    }

    /**
     * What a sealed email says now; null when there is nothing left to say, as when
     * the class it is about was deleted, or when it was not written by
     * this app with this key (nothing else is ever read back as an email).
     */
    public static function open(string $payload, User $user): mixed
    {
        try {
            $message = unserialize(Crypt::decryptString($payload));
        } catch (Throwable $e) {
            return $e instanceof ModelNotFoundException || $e instanceof DecryptException ? null : throw $e;
        }

        return $message instanceof LooksAgain ? $message->asItStands($user) : $message;
    }
}
