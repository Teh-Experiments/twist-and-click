<?php

namespace App\Enums;

/** What a teacher sees of the calendar, chosen by the managers for each teacher. */
enum TeacherScope: string
{
    /** Every class of the school. */
    case All = 'all';
    /** Only the classes they are assigned to. */
    case Assigned = 'assigned';
}
