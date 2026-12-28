<?php

namespace App\Enums;

/** The part of the day a student can practise. */
enum BoardTime: string
{
    case Morning = 'morning';
    case Afternoon = 'afternoon';
    case Evening = 'evening';
}
