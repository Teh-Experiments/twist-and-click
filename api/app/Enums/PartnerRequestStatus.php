<?php

namespace App\Enums;

/** Where a student's request to be linked with a partner is. */
enum PartnerRequestStatus: string
{
    /** Waiting for the partner. */
    case Pending = 'pending';
    /** The partner said yes: waiting for the school. */
    case Accepted = 'accepted';
    /** The partner said no. */
    case Declined = 'declined';
    /** The school said no. */
    case Rejected = 'rejected';

    /** @return list<self> */
    public static function open(): array
    {
        return [self::Pending, self::Accepted];
    }
}
