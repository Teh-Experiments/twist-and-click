<?php

namespace App\Enums;

/**
 * What an event is, from a fixed list so it is translated and needs no
 * setup. It sets the icon and colour and lets students filter; the event's
 * own name carries the school's word for it (a milonga is a social dance).
 */
enum EventKind: string
{
    case Social = 'social';
    case Party = 'party';
    case Practice = 'practice';
    case Workshop = 'workshop';
    case Festival = 'festival';
    case OpenClass = 'open_class';
    case Talk = 'talk';
    case Show = 'show';
    case Other = 'other';
}
