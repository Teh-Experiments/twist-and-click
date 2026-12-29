<?php

namespace App\Support\Schedule;

use App\Enums\NoticeGroup;
use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Mail\TeacherForDate;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\TeacherAbsence;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Who teaches one date of a weekly class, when it is not its usual teachers:
 * accounts, someone without one (by name), or both. That date is theirs in
 * everything: their calendar, who is coming, the emails about it. Choosing
 * the usual teachers again puts it back in line with its class.
 */
class Substitutes
{
    public function __construct(private readonly Notices $notices, private readonly ClassPage $page) {}

    /**
     * Changes who teaches it. Returns the accounts that teach it now and did
     * not, and those that did and no longer do.
     *
     * @param  list<int>  $teacherIds  none, and no name: its usual teachers
     * @return array{added: list<int>, removed: list<int>}
     */
    public function change(ClassSession $session, array $teacherIds, ?string $name): array
    {
        abort_if($session->status !== SessionStatus::Scheduled, 422, __('school.date_cancelled_teachers'));
        abort_if($session->starts_at->isPast(), 422, __('school.date_started_teachers'));
        $before = $session->teachersThatDay()->pluck('id')->all();
        $usual = $session->danceClass->teachers->modelKeys();
        // From a page opened before they were deactivated.
        $gone = User::query()->whereIn('id', array_diff($teacherIds, $before, $usual))->where('active', false)->exists();
        abort_if($gone, 422, __('school.teacher_inactive'));
        // The same as every week stays the class's, and follows it.
        $same = $name === null && array_diff($usual, $teacherIds) === [] && array_diff($teacherIds, $usual) === [];
        $session->update(['own_teacher_name' => $name]);
        $session->ownTeachers()->sync($same ? [] : $teacherIds);
        $session->load('ownTeachers');
        $now = $session->teachersThatDay()->pluck('id')->all();

        return ['added' => array_values(array_diff($now, $before)), 'removed' => array_values(array_diff($before, $now))];
    }

    /**
     * The class has other teachers now: a date to come that was only different
     * because they taught it is like every other week again.
     */
    public function settle(DanceClass $class): void
    {
        $usual = $class->teachers()->pluck('users.id')->sort()->values()->all();
        $dates = ClassSession::query()->with('ownTeachers')->where('dance_class_id', $class->id)
            ->where('starts_at', '>', now())->whereNull('own_teacher_name')->whereHas('ownTeachers')->get();
        foreach ($dates as $session) {
            if ($session->ownTeachers->pluck('id')->sort()->values()->all() === $usual) {
                $session->ownTeachers()->detach();
            }
        }
    }

    /**
     * A teacher who leaves the school: the dates to come they took over go
     * back to whoever else teaches them, or to the class's usual teachers,
     * who are told unless they said that they can't: then the date is under
     * "Needs attention" again, also when it was marked as sorted out. Dates already taught stay theirs.
     */
    public function release(User $teacher, bool $notify = true): void
    {
        foreach ($teacher->covers()->with('danceClass')->get() as $session) {
            $before = $session->teachersThatDay()->pluck('id')->all();
            $session->ownTeachers()->detach($teacher->id);
            $session->load('ownTeachers');
            $away = TeacherAbsence::query()->where('class_session_id', $session->id)->pluck('user_id')->all();
            $back = array_diff($session->teachersThatDay()->pluck('id')->all(), $before);
            // What had sorted it out was the substitute.
            TeacherAbsence::query()->where('class_session_id', $session->id)->whereIn('user_id', $back)->update(['handled_at' => null]);
            $added = array_values(array_diff($back, $away));
            if ($notify && $added !== []) {
                $this->notify($session, ['added' => $added, 'removed' => []], null);
            }
        }
        // Cancelled dates too: they may be put back on.
        $off = DB::table('class_session_teacher')->where('user_id', $teacher->id)
            ->whereIn('class_session_id', ClassSession::query()->where('starts_at', '>', now())->select('id'))->pluck('class_session_id');
        DB::table('class_session_teacher')->where('user_id', $teacher->id)->whereIn('class_session_id', $off)->delete();
        TeacherAbsence::query()->whereIn('class_session_id', $off)->update(['handled_at' => null]);
    }

    /**
     * Tells the teachers it changes for, never the students: they see in the
     * app who teaches it.
     *
     * @param  array{added: list<int>, removed: list<int>}  $changed
     * @return array{teachers: int, mail_configured: bool}
     */
    public function notify(ClassSession $session, array $changed, ?string $note): array
    {
        $people = User::query()->whereIn('id', [...$changed['added'], ...$changed['removed']])->where('active', true)->with('pushDevices')->orderBy('name')->get();
        $told = 0;
        foreach ($people as $teacher) {
            $mail = (new TeacherForDate($session, in_array($teacher->id, $changed['added'], true), $note))->opening($this->page->of($session, $teacher, teaching: true));
            // Pointless once the class has started.
            $told += (int) Notices::leaves($this->notices->tell($teacher, $mail, NoticeGroup::Classes, 'teacher_change', $session->starts_at));
        }

        return ['teachers' => $told, 'mail_configured' => SchoolMail::configured()];
    }

    /**
     * The teachers to choose from, with what else they teach at that hour
     * and whether they said they can't teach this date.
     *
     * @return list<array{id: int, name: string, busy: string|null, away: bool}>
     */
    public function choices(ClassSession $session): array
    {
        $now = $session->teachersThatDay()->pluck('id');
        $away = TeacherAbsence::query()->where('class_session_id', $session->id)->pluck('user_id');
        $sameHour = $this->atTheSameHour($session);

        return User::query()->where('role', Role::Teacher)
            ->where(fn ($q) => $q->where('active', true)->orWhereIn('id', $now))
            ->orderBy('name')->get()
            ->map(fn (User $t) => [
                'id' => $t->id,
                'name' => $t->name,
                'busy' => $sameHour->first(fn (ClassSession $s) => $s->isTaughtBy($t))?->danceClass->title(),
                'away' => $away->contains($t->id),
            ])->values()->all();
    }

    /** @return Collection<int, ClassSession> */
    private function atTheSameHour(ClassSession $session): Collection
    {
        return ClassSession::query()->with(['danceClass.discipline', 'danceClass.level'])
            ->whereKeyNot($session->id)->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '<', $session->ends_at)->where('ends_at', '>', $session->starts_at)
            ->orderBy('starts_at')->get()->toBase();
    }
}
