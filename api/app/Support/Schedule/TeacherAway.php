<?php

namespace App\Support\Schedule;

use App\Enums\NoticeGroup;
use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Mail\TeacherCannotTeach;
use App\Models\ClassSession;
use App\Models\TeacherAbsence;
use App\Models\User;
use App\Support\Partners\RepeatedNews;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\RateLimiter;

/**
 * A teacher says they can't teach one date of a class of theirs, before it
 * starts, and can take it back. The managers are told (by notification or email) and see it under
 * "Needs attention" until someone else teaches that date (Substitutes) or
 * they mark it as sorted out. Students are told nothing:
 * whether the class goes ahead is for the school to say.
 */
class TeacherAway
{
    /** Dates (or changes of mind) one teacher can tell the managers about in a day. */
    private const DAILY = 40;

    public function __construct(private readonly Notices $notices, private readonly RepeatedNews $repeated) {}

    public function report(User $teacher, ClassSession $session, ?string $note): TeacherAbsence
    {
        $this->ensureTheirs($teacher, $session);
        abort_if($session->status !== SessionStatus::Scheduled, 422, __('absences.cancelled'));
        $absence = TeacherAbsence::query()->firstOrCreate(
            ['class_session_id' => $session->id, 'user_id' => $teacher->id],
            ['note' => $note],
        );
        abort_unless($absence->wasRecentlyCreated, 422, __('absences.already'));
        $this->tellManagers($teacher, $session, $note, back: false);

        return $absence;
    }

    public function withdraw(User $teacher, ClassSession $session): void
    {
        $this->ensureTheirs($teacher, $session);
        abort_if($session->status !== SessionStatus::Scheduled, 422, __('absences.cancelled'));
        TeacherAbsence::query()->where('class_session_id', $session->id)->where('user_id', $teacher->id)->firstOrFail()->delete();
        $this->tellManagers($teacher, $session, null, back: true);
    }

    /**
     * Who can't teach these dates, of the teachers their classes have now and
     * those of the date alone. "replaced" when someone else teaches it instead.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return array<int, list<array{id: int, user_id: int, name: string, note: ?string, handled: bool, replaced: bool}>> by session id; none for dates without any
     */
    public function on(Collection $sessions): array
    {
        $byId = $sessions->keyBy('id');

        return TeacherAbsence::query()->with('teacher:id,name')->whereIn('class_session_id', $byId->keys())->orderBy('id')->get()
            ->filter(fn (TeacherAbsence $a) => $byId[$a->class_session_id]->danceClass->teachers->contains('id', $a->user_id)
                || $byId[$a->class_session_id]->isTaughtBy($a->teacher))
            ->groupBy('class_session_id')
            ->map(fn (Collection $list) => $list->map(fn (TeacherAbsence $a) => [
                'id' => $a->id,
                'user_id' => $a->user_id,
                'name' => $a->teacher->name,
                'note' => $a->note,
                'handled' => $a->handled_at !== null,
                'replaced' => ! $byId[$a->class_session_id]->isTaughtBy($a->teacher),
            ])->values()->all())->all();
    }

    /**
     * The dates to come nobody has sorted out yet, soonest first.
     *
     * @return list<array{session_id: int, date: string, start: string, class: string, teacher: string}>
     */
    public function toSortOut(): array
    {
        $timezone = app(SessionScheduler::class)->timezone();

        return TeacherAbsence::query()
            ->with(['teacher:id,name', 'session.danceClass.discipline', 'session.danceClass.level'])
            ->whereNull('handled_at')
            ->whereHas('session', fn ($q) => $q->where('ends_at', '>', now())->where('status', SessionStatus::Scheduled))
            ->get()
            ->filter(fn (TeacherAbsence $a) => $a->session->isTaughtBy($a->teacher))
            ->sortBy(fn (TeacherAbsence $a) => $a->session->starts_at)
            ->map(fn (TeacherAbsence $a) => [
                'session_id' => $a->class_session_id,
                'date' => $a->session->date->toDateString(),
                'start' => $a->session->starts_at->setTimezone($timezone)->format('H:i'),
                'class' => $a->session->danceClass->title(),
                'teacher' => $a->teacher->name,
            ])->values()->all();
    }

    /** Only a date they teach, and only before it starts. */
    private function ensureTheirs(User $teacher, ClassSession $session): void
    {
        abort_unless($session->isTaughtBy($teacher), 404);
        abort_if($session->starts_at->isPast(), 422, __('absences.started'));
    }

    private function tellManagers(User $teacher, ClassSession $session, ?string $note, bool $back): void
    {
        // Past that they still see it under "Needs attention".
        if (! RateLimiter::attempt('teacher-away|'.$teacher->id, self::DAILY, fn () => true, 86400)) {
            return;
        }
        $about = "teacher|{$teacher->id}|{$session->id}";
        [$news, $usual] = $back ? ['back', 'away'] : ['away', 'back'];
        foreach (User::query()->where('role', Role::Manager->value)->where('active', true)->get() as $manager) {
            $wait = $this->repeated->wait($manager, $about, $news, $usual);
            if ($wait !== null) {
                // Pointless once the class has started.
                $told = $this->notices->tell($manager, new TeacherCannotTeach($session, $teacher->name, $note, $back), NoticeGroup::Teachers, 'teacher_away', $session->starts_at, CarbonImmutable::now()->addMinutes($wait));
                $this->repeated->told($manager, $about, $news, $told);
            }
        }
    }
}
