<?php

namespace App\Support\Schedule;

use App\Enums\TeacherScope;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

/**
 * What a teacher may see and do. Each teacher sees the whole calendar or only
 * the classes they are assigned to and the dates they take over from someone
 * else, as the managers chose; a class that changes teachers leaves the dates
 * already held to those who had it. On any date they
 * see, they can record that a student told them they can't come, and, once it
 * has started, mark a student as not come. They can take back such a mark (a
 * teacher's or a manager's) and, before the class, a notice they recorded
 * themselves, never one the student gave.
 */
class TeacherAccess
{
    public function seesAll(User $teacher): bool
    {
        return $teacher->teacher_scope === TeacherScope::All;
    }

    /**
     * Limits a query of sessions to the ones the teacher sees.
     *
     * @param  Builder<ClassSession>  $sessions
     * @return Builder<ClassSession>
     */
    public function sessions(Builder $sessions, User $teacher): Builder
    {
        return $this->seesAll($teacher)
            ? $sessions
            : $sessions->where(fn ($q) => $q
                ->where(fn ($c) => $c->where('teachers_kept', false)->whereHas('danceClass.teachers', fn ($t) => $t->whereKey($teacher->id)))
                ->orWhereHas('ownTeachers', fn ($t) => $t->whereKey($teacher->id)));
    }

    public function canSee(User $teacher, ClassSession $session): bool
    {
        return $this->seesAll($teacher)
            || $session->danceClass->teachers->contains('id', $teacher->id)
            || $session->ownTeachers->contains('id', $teacher->id);
    }

    /** 404 rather than 403, so a teacher cannot tell which other dates exist. */
    public function ensureCanSee(User $teacher, ClassSession $session): void
    {
        abort_unless($this->canSee($teacher, $session), 404);
    }

    /** Recorded by the school after the class started: the student did not come and said nothing. */
    public static function isNoShow(Absence $absence, ClassSession $session): bool
    {
        return $absence->recorded_by !== null
            && $absence->recorded_by !== $absence->user_id
            && $absence->noticed_at->greaterThanOrEqualTo($session->starts_at);
    }
}
