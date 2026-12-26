<?php

namespace App\Enums;

enum Role: string
{
    case Manager = 'manager';
    /** Sees the class calendar and marks who didn't come. */
    case Teacher = 'teacher';
    case Student = 'student';
}
