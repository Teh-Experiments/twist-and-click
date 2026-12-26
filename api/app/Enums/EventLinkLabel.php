<?php

namespace App\Enums;

/** The words on an event's main button, which opens the school's own form or ticket page. */
enum EventLinkLabel: string
{
    case SignUp = 'sign_up';
    case Tickets = 'tickets';
    case Info = 'info';
}
