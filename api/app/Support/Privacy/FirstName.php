<?php

namespace App\Support\Privacy;

use App\Support\Mail\SchoolMail;

/**
 * The first name of a student or a teacher, for whoever is not to see the
 * whole one: the bulletin board and a locked phone. A name written with the
 * surname first ("López García, Ana") has it after the comma, and any kind of
 * space ends it, also the ones that come with a text copied from a web page.
 */
class FirstName
{
    public static function of(string $name): string
    {
        $name = SchoolMail::line($name);
        $after = trim(mb_substr((string) mb_strstr($name, ','), 1));

        return preg_match('/[^\s\p{Z},]+/u', $after === '' ? $name : $after, $first) ? $first[0] : $name;
    }
}
