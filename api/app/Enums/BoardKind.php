<?php

namespace App\Enums;

/** What a student looks for someone for, on the bulletin board. */
enum BoardKind: string
{
    /** To enrol in a class together. */
    case ClassTogether = 'class';
    /** To practise outside the classes. */
    case Practice = 'practice';
}
