<?php

namespace App\Enums;

/** How long a term lasts. Informational: the term's own dates are what count. */
enum TermPeriod: string
{
    case Monthly = 'monthly';
    case Bimonthly = 'bimonthly';
    case Quarterly = 'quarterly';
}
