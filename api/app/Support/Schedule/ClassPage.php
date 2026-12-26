<?php

namespace App\Support\Schedule;

use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\User;

/** The page that news about a class opens, for whoever gets it: only one they can see. */
class ClassPage
{
    public function __construct(private readonly TeacherAccess $access) {}

    public function of(ClassSession $session, User $to, bool $teaching): string
    {
        if ($teaching) {
            return $this->access->canSee($to, $session) ? 'teacher/sessions/'.$session->id : 'teacher';
        }
        $enrolled = Enrolment::query()->where('user_id', $to->id)
            ->where('dance_class_id', $session->dance_class_id)->where('term_id', $session->term_id)->exists();

        // Someone who only took a spot that day has it on Home.
        return $enrolled ? "student/classes/{$session->dance_class_id}?term={$session->term_id}" : 'student';
    }

    /**
     * Of several dates: their page when all are of one class, else Home.
     *
     * @param  non-empty-list<ClassSession>  $sessions
     */
    public function ofAll(array $sessions, User $to, bool $teaching): string
    {
        $one = count(array_unique(array_map(fn (ClassSession $s) => $s->dance_class_id, $sessions))) === 1;

        return $one ? $this->of($sessions[0], $to, $teaching) : ($teaching ? 'teacher' : 'student');
    }
}
