<?php

namespace App\Support\Progress;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\StudentGoal;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Pauses;

/**
 * A student's own goal for a term: how many classes they want to dance. The
 * app suggests the number of their classes in the term ("planned"), but the
 * number is theirs.
 */
class TermGoal
{
    public const MAX = 500;

    public function __construct(private readonly Pauses $pauses) {}

    /** @return array{classes: ?int, planned: int, danced: int, reached: bool} */
    public function for(User $student, Term $term, int $danced): array
    {
        $classes = StudentGoal::query()->where('user_id', $student->id)->where('term_id', $term->id)->value('classes');

        return [
            'classes' => $classes,
            'planned' => $this->planned($student, $term),
            'danced' => $danced,
            'reached' => $classes !== null && $danced >= $classes,
        ];
    }

    /** Their classes in the term that are not cancelled, held or still to come, leaving out pauses. */
    public function planned(User $student, Term $term): int
    {
        $enrolments = Enrolment::query()->where('user_id', $student->id)->where('term_id', $term->id)->get();
        $pauses = $this->pauses->of([$student->id]);

        return ClassSession::query()->where('status', SessionStatus::Scheduled->value)->ofEnrolments($enrolments)->get()
            ->reject(fn (ClassSession $s) => Pauses::covers($pauses, $student->id, $s->date->toDateString()))
            ->count();
    }

    /** Sets the goal, or takes it away with null. */
    public function set(User $student, Term $term, ?int $classes): void
    {
        if ($classes === null) {
            StudentGoal::query()->where('user_id', $student->id)->where('term_id', $term->id)->delete();

            return;
        }
        StudentGoal::query()->updateOrCreate(['user_id' => $student->id, 'term_id' => $term->id], ['classes' => $classes]);
    }
}
