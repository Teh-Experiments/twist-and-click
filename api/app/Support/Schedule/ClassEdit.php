<?php

namespace App\Support\Schedule;

use App\Http\Resources\DanceClassResource;
use App\Models\DanceClass;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Partners\Couples;
use Carbon\CarbonImmutable;

/**
 * A manager adds a weekly class, changes it or takes a change back: what is
 * checked, what is saved and who is told, in the order it has to happen. A
 * change that takes something from people is only saved once the manager has
 * seen what (RemovalImpact) and confirms.
 *
 * @phpstan-import-type Emails from ClassEdited
 */
class ClassEdit
{
    public function __construct(
        private readonly SchoolClock $clock,
        private readonly ScheduleChanges $changes,
        private readonly ScheduleChangeNotices $notices,
        private readonly RemovalImpact $impact,
        private readonly RoomClashes $rooms,
        private readonly Couples $couples,
        private readonly ClassTeachers $teachers,
        private readonly HeldDates $held,
    ) {}

    /**
     * @param  array<string, mixed>  $fields  the class's own
     * @param  list<int>  $teacherIds
     */
    public function add(array $fields, array $teacherIds, ?CarbonImmutable $from, bool $confirmed): ClassEdited
    {
        return TimetableLock::change(function () use ($fields, $teacherIds, $from, $confirmed) {
            $class = new DanceClass;
            $this->changes->prepare($class, $fields, $from);
            $this->rooms->refuse($class);
            if (! $confirmed && $question = $this->impact->ofSaving($class, $teacherIds)) {
                return new ClassEdited($class, $question);
            }
            $this->changes->save($class);
            $this->teachers->change($class, $teacherIds);

            return new ClassEdited($class);
        });
    }

    /**
     * @param  array<string, mixed>  $fields  the class's own that change
     * @param  list<int>|null  $teacherIds  null when they stay
     * @param  CarbonImmutable|null  $from  the first day with the new times; null for today
     */
    public function change(int $id, array $fields, ?array $teacherIds, ?CarbonImmutable $from, bool $confirmed, bool $notify, User $by): ClassEdited
    {
        return TimetableLock::change(function () use ($id, $fields, $teacherIds, $from, $confirmed, $notify, $by) {
            $class = $this->asItIsNow($id);
            $today = $this->clock->today();
            $begun = $class->starts_on === null || $class->starts_on->lessThanOrEqualTo($today);
            $before = $begun ? ScheduleChangeNotices::times($class) : null;
            $changed = $this->changes->prepare($class, $fields, $from);
            $this->rooms->refuse($class);
            $this->couples->refuseAlone($class);
            if (! $confirmed && $question = $this->impact->ofSaving($class, $teacherIds)) {
                return new ClassEdited($class, $question);
            }

            // Whom it reaches and what it takes away, read before it is saved.
            $since = $from ?? $today;
            // A class that has not started yet: from its first day.
            $since = $begun ? $since : $since->max($class->starts_on ?? $since);
            $students = $this->notices->students($class, $since);
            $removed = $this->notices->removed($class);

            $this->held->keepName($class, $teacherIds);
            $freed = $this->changes->save($class, $by->id);
            $teachers = $teacherIds === null ? ['added' => [], 'removed' => []] : $this->teachers->change($class, $teacherIds);
            $class->refresh()->load(DanceClassResource::WITH);

            $emails = null;
            if (! $notify || ! $class->active) {
                $this->teachers->quietly($class, $teachers);
            } elseif ($changed || $teachers['added'] !== [] || $teachers['removed'] !== []) {
                $emails = $changed ? $this->notices->notify($class, $students, $before, $since, $removed, $teachers['added'])
                    : ['sent' => 0, 'teachers' => 0, 'mail_configured' => SchoolMail::configured()];
                $emails['teachers'] += $this->teachers->notify($class, $teachers);
            }

            return new ClassEdited($class, emails: $emails, spotsFreed: $freed,
                todayAt: $changed && $class->scheduleChange === null ? $this->notices->todayAt($class) : null);
        });
    }

    /** Takes back a change of day, time or room that has not arrived yet. */
    public function takeBack(int $id, bool $confirmed, bool $notify, User $by): ClassEdited
    {
        return TimetableLock::change(function () use ($id, $confirmed, $notify, $by) {
            $class = $this->asItIsNow($id);
            $change = $class->scheduleChange;
            abort_if($change === null, 404);
            $before = ScheduleChangeNotices::times($change);

            $class->setRelation('scheduleChange', null);
            $this->rooms->refuse($class);
            if (! $confirmed && $question = $this->impact->ofSaving($class)) {
                return new ClassEdited($class, $question);
            }
            $students = $this->notices->students($class, $change->from_date);
            $removed = $this->notices->removed($class);
            $freed = $this->changes->save($class, $by->id);
            $class->refresh()->load(DanceClassResource::WITH);

            return new ClassEdited($class, spotsFreed: $freed, emails: $class->active && $notify
                ? $this->notices->notify($class, $students, $before, $change->from_date, $removed) : null);
        });
    }

    /** Another manager may have just saved it. */
    private function asItIsNow(int $id): DanceClass
    {
        $this->changes->applyDue();

        return DanceClass::query()->findOrFail($id);
    }
}
