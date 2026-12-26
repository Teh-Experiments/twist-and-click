<?php

namespace App\Enums;

enum CancelReason: string
{
    /** Cancelled because a holiday covers its date. Undone when the holiday goes. */
    case Holiday = 'holiday';
    /** Cancelled by a manager for this one date. */
    case Manual = 'manual';
}
