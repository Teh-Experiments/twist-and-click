<?php

namespace App\Enums;

/** What a student wants to practise for. */
enum BoardGoal: string
{
    /** What was done in class. */
    case Review = 'review';
    case Technique = 'technique';
    case Choreography = 'choreography';
    case Competition = 'competition';
    /** To dance at parties. */
    case Social = 'social';
}
