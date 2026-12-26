<?php

namespace App\Support\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;

/** An email that can stop being true while it waits in the outbox, so it is looked at again as it leaves. */
interface LooksAgain
{
    /** The email as things stand now, or null when there is nothing left to tell this person. */
    public function asItStands(User $to): ?Mailable;
}
