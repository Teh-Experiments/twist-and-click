<?php

namespace App\Support\Schedule;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\SessionVisitor;
use App\Models\SpotClaim;
use App\Models\TeacherAbsence;
use App\Models\Term;
use App\Models\WaitlistEntry;
use App\Support\Attendance\UntoldVisitors;
use App\Support\Enrolment\Enrolments;
use App\Support\Mail\MailDates;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * What goes with class dates that are about to be removed, to ask the manager
 * first: a change that takes nothing of anyone's needs no question.
 *
 * @phpstan-type Impact array{sessions: int, absences: int, spots: int, visitors: int, students: int, busy: int, changed: int}
 * @phpstan-type Question array{message: string, confirm_required: true, impact: Impact}
 */
class RemovalImpact
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly PeopleClashes $people,
        private readonly Enrolments $enrolments,
    ) {}

    /**
     * @param  Collection<int, ClassSession>  $sessions
     * @param  int  $students  how many are taken out of a class with them
     * @return Impact
     */
    public function of(Collection $sessions, int $students = 0): array
    {
        $ids = $sessions->pluck('id');

        return [
            'sessions' => $ids->count(),
            'absences' => Absence::query()->whereIn('class_session_id', $ids)->count(),
            'spots' => SpotClaim::query()->active()->whereIn('class_session_id', $ids)->count(),
            'visitors' => SessionVisitor::query()->whereIn('class_session_id', $ids)->count(),
            'students' => $students,
            // Who would have two classes at the same hour (PeopleClashes).
            'busy' => 0,
            // Dates with a time, room or teacher of their own that go.
            'changed' => 0,
        ];
    }

    /**
     * The question to ask before going on, or null when nobody loses anything.
     *
     * @param  Impact  $impact
     * @param  string  $text  the translation that says it, given what goes (:what)
     * @param  Collection<int, ClassSession>|null  $sessions  the dates that go, to name the visitors nobody will write to
     * @return Question|null
     */
    public function question(array $impact, string $text, ?Collection $sessions = null): ?array
    {
        if (! $impact['absences'] && ! $impact['spots'] && ! $impact['visitors'] && ! $impact['students']) {
            return null;
        }

        $gone = collect(['sessions', 'students', 'absences', 'spots', 'visitors'])->filter(fn (string $k) => $impact[$k] > 0)
            ->map(fn (string $k) => trans_choice('school.removes.'.$k, $impact[$k]));

        $untold = $sessions ? UntoldVisitors::text($sessions) : null;

        return ['message' => __($text, ['what' => $gone->join(', ')]).($untold ? "\n\n".$untold : ''), 'confirm_required' => true, 'impact' => $impact];
    }

    /**
     * What saving a weekly class does to people: the notices and spots that
     * go with its dates, the students of one that is deactivated and those
     * who wait for it, the dates changed on their own (their students were
     * told of another hour or room), the visitors to tell in person, who
     * would have two classes at once, and who would need a role.
     *
     * @param  DanceClass  $class  prepared, not saved yet
     * @param  list<int>|null  $teacherIds  the teachers it will have, or null when they stay
     * @return Question|null
     */
    public function ofSaving(DanceClass $class, ?array $teacherIds = null): ?array
    {
        $removed = $this->scheduler->removedBy($class);
        $own = $this->ownDates($removed);
        $busy = $this->people->of($class, $teacherIds);
        // Everybody leaves a class that is deactivated.
        $closing = $class->isDirty('active') && ! $class->active;
        $leaving = $closing ? $this->enrolments->running($class)->unique('user_id')->count() : 0;
        $impact = [...$this->of($removed, $leaving), 'busy' => $busy['people'], 'changed' => $own->count()];
        $texts = array_filter([
            $this->question($impact, 'school.class_change_removes')['message'] ?? null,
            // A new hour can be emailed; the end of the class is for the school to say.
            $leaving ? trans_choice('school.class_closed_quietly', $leaving) : null,
            $closing ? $this->waiting($class) : null,
            $own->isEmpty() ? null : trans_choice('school.class_change_own_dates', $own->count(), ['dates' => $this->days($own)]),
            $closing ? null : $this->teachersAway($class, $removed, $teacherIds),
            UntoldVisitors::text($removed->concat($this->moved($class, $removed))),
            $busy['people'] ? $busy['message'] : null,
            $this->withoutRole($class),
        ]);

        return $texts === [] ? null : ['message' => implode("\n\n", $texts), 'confirm_required' => true, 'impact' => $impact];
    }

    /**
     * What a term's new dates take from people: the notices, spots and visitors
     * of the dates left outside, the students with no day in it any more, and
     * the dates changed on their own, which would come back with the usual time.
     *
     * @param  Collection<int, ClassSession>  $removed
     * @return Question|null
     */
    public function ofTermDates(Collection $removed, int $students): ?array
    {
        $own = $this->ownDates($removed);
        $impact = [...$this->of($removed, $students), 'changed' => $own->count()];
        $texts = array_filter([
            $this->question($impact, 'school.term_change_removes', $removed)['message'] ?? null,
            $own->isEmpty() ? null : trans_choice('school.term_change_own_dates', $own->count(), ['dates' => $this->byClass($own)]),
        ]);

        return $texts === [] ? null : ['message' => implode("\n\n", $texts), 'confirm_required' => true, 'impact' => $impact];
    }

    /**
     * The dates that go ahead with a time, a room or teachers of their own: people were told.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return Collection<int, ClassSession>
     */
    private function ownDates(Collection $sessions): Collection
    {
        return $sessions->filter(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled && ($s->hasOwnTimes() || $s->hasOwnTeachers()));
    }

    /**
     * The teachers who had said they can't teach a date that another day takes
     * the place of: about the new day they have said nothing.
     *
     * @param  Collection<int, ClassSession>  $removed
     * @param  list<int>|null  $teacherIds  who goes on teaching it; null for everyone
     */
    private function teachersAway(DanceClass $class, Collection $removed, ?array $teacherIds): ?string
    {
        $byId = $removed->filter(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled
            && $class->timesOn($s->date)->weekday !== $s->date->isoWeekday())->keyBy('id');
        $away = TeacherAbsence::query()->with('teacher:id,name')->whereIn('class_session_id', $byId->keys())
            ->when($teacherIds !== null, fn ($q) => $q->whereIn('user_id', $teacherIds))->get()->toBase()
            ->groupBy('user_id')
            ->map(fn (Collection $mine) => $mine->first()->teacher->name.' ('.$this->days($mine->map(fn (TeacherAbsence $a) => $byId[$a->class_session_id])).')')
            ->sort(SORT_NATURAL | SORT_FLAG_CASE);

        return $away->isEmpty() ? null : trans_choice('school.class_change_teachers_away', $away->count(), ['who' => $away->join('; ')]);
    }

    /** Danced alone until now and with a partner from now on: nobody has said who leads. */
    private function withoutRole(DanceClass $class): ?string
    {
        if (! $class->exists || ! $class->active || ! $class->isDirty('discipline_id') || ! $class->discipline()->value('partnered')) {
            return null;
        }
        $n = $this->enrolments->running($class)->whereNull('role')->unique('user_id')->count();

        return $n ? trans_choice('school.class_without_roles', $n) : null;
    }

    /**
     * The same for a whole style that gets partners.
     *
     * @return Question|null
     */
    public function ofPartnering(Discipline $discipline): ?array
    {
        $n = $discipline->classes()->where('active', true)->get()->toBase()
            ->flatMap(fn (DanceClass $class) => $this->enrolments->running($class)->whereNull('role')->pluck('user_id'))->unique()->count();

        return $n ? ['message' => trans_choice('school.class_without_roles', $n), 'confirm_required' => true, 'impact' => $this->of(collect(), $n)] : null;
    }

    /**
     * The dates to come that saving the class keeps, but at another hour or in
     * another room. Today's stays as it was when its new hour has gone by.
     *
     * @param  Collection<int, ClassSession>  $removed
     * @return Collection<int, ClassSession>
     */
    private function moved(DanceClass $class, Collection $removed): Collection
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('starts_at', '>', CarbonImmutable::now())
            ->whereNotIn('id', $removed->pluck('id'))->get()->toBase()
            ->filter(function (ClassSession $s) use ($class) {
                $new = $this->scheduler->placement($class, $s, $s->date);

                return $new['starts_at']->isFuture() && (! $new['starts_at']->equalTo($s->starts_at) || ! $new['ends_at']->equalTo($s->ends_at)
                    || (int) ($new['room_id'] ?? $class->room_id) !== (int) ($s->room_id ?? $class->getOriginal('room_id')));
            });
    }

    /**
     * What deleting a class or a term takes with it: its dates and enrolments.
     *
     * @param  string  $text  the translation that says it
     * @return Question|null
     */
    public function ofDeleting(DanceClass|Term $record, string $text): ?array
    {
        $sessions = $record->sessions()->get()->toBase();
        $impact = $this->of($sessions, $record->enrolments()->distinct()->count('user_id'));
        $waiting = $record instanceof DanceClass ? $this->waiting($record) : null;
        $texts = array_filter([$this->question($impact, $text, $sessions)['message'] ?? null, $waiting]);

        return $texts === [] ? null : ['message' => implode("\n\n", $texts), 'confirm_required' => true, 'impact' => $impact];
    }

    /** The list of those who wait for a class goes with it. */
    private function waiting(DanceClass $class): ?string
    {
        $n = WaitlistEntry::query()->waiting()->where('dance_class_id', $class->id)->count();

        return $n ? trans_choice('school.class_waitlist_goes', $n) : null;
    }

    /**
     * The days of each class: "Lindy Hop Beginners (Tuesday 9 February)".
     *
     * @param  Collection<int, ClassSession>  $sessions
     */
    private function byClass(Collection $sessions): string
    {
        return $sessions->groupBy('dance_class_id')->map(fn (Collection $its) => $its->first()->danceClass->title().' ('.$this->days($its).')')->join('; ');
    }

    /** @param  Collection<int, ClassSession>  $sessions */
    private function days(Collection $sessions): string
    {
        return MailDates::days($sessions->sortBy('starts_at')->map(fn (ClassSession $s) => $s->date->toDateString())->values()->all(), null);
    }
}
