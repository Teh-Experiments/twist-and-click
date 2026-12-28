<?php

namespace App\Enums;

/** Who a student looks for to practise with, on the bulletin board. */
enum BoardCompany: string
{
    /** One person: in a style with roles, one who dances the other one. */
    case Person = 'person';
    /** Several people, whatever they dance: a choreography, a group that trains. */
    case Group = 'group';
    /** The student has a partner, and they look for other couples. */
    case Couples = 'couples';
}
