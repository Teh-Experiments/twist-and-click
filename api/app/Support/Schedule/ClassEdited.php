<?php

namespace App\Support\Schedule;

use App\Models\DanceClass;

/**
 * What came of saving a weekly class (ClassEdit): the question the manager has
 * to answer first, and then nothing was saved, or what the change did.
 *
 * @phpstan-import-type Question from RemovalImpact
 *
 * @phpstan-type Emails array{sent: int, teachers: int, mail_configured: bool}
 */
final readonly class ClassEdited
{
    /**
     * @param  Question|null  $question
     * @param  Emails|null  $emails  null when there was nothing to tell, or nobody was to be told
     * @param  int  $spotsFreed  students who gave back a spot in a class at the hour this one now has
     * @param  string|null  $todayAt  the hour today's class keeps, if another
     */
    public function __construct(
        public DanceClass $class,
        public ?array $question = null,
        public ?array $emails = null,
        public int $spotsFreed = 0,
        public ?string $todayAt = null,
    ) {}
}
