<?php

namespace App\Enums;

/** Students and teachers see published and cancelled events; drafts are the managers' own. */
enum EventState: string
{
    case Draft = 'draft';
    case Published = 'published';
    case Cancelled = 'cancelled';
}
