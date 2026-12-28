<?php

namespace App\Enums;

/** What came of someone's interest in a post of the bulletin board. */
enum BoardInterestStatus: string
{
    /** Whoever posted has not answered. */
    case Pending = 'pending';
    /** They want to be in touch: the interested one has their email address. */
    case Accepted = 'accepted';
    /** They do not. */
    case Declined = 'declined';
}
