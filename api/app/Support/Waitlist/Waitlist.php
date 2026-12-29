<?php

namespace App\Support\Waitlist;

use App\Enums\DanceRole;
use App\Enums\NoticeGroup;
use App\Mail\PlaceGiven;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Notice;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Support\Enrolment\EnrolmentRules;
use App\Support\Enrolment\Enrolments;
use App\Support\Push\Notices;
use App\Support\Schedule\SessionScheduler;
use App\Support\System\SwitchedOff;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Who waits for a place in a class. Students join the list of a class that is
 * full, or full for their role, themselves (unless the school turned that off), and the school puts anyone on any list. Nobody gets a place by
 * themselves: a manager enrols whoever they choose, which takes them off it
 * (as any other way of enrolling them does, see Enrolments).
 */
class Waitlist
{
    /** What a class is shown with. */
    public const CLASS_WITH = ['discipline', 'level', 'room'];

    public function __construct(
        private readonly Places $places,
        private readonly EnrolmentRules $rules,
        private readonly Enrolments $enrolments,
        private readonly Notices $notices,
        private readonly SessionScheduler $scheduler,
    ) {}

    /** @return Collection<int, WaitlistEntry> the lists a student is on */
    public function of(User $student): Collection
    {
        return WaitlistEntry::query()->waiting()->where('user_id', $student->id)
            ->with(array_map(fn (string $r) => 'danceClass.'.$r, self::CLASS_WITH))->get();
    }

    /**
     * The classes a student can wait for, by weekday and time: the roles with
     * no place left (none in a class without roles), and the one they last had
     * in that discipline if it is one of them.
     *
     * @return list<array{class: DanceClass, roles: list<DanceRole>, role: DanceRole|null}>
     */
    public function open(User $student): array
    {
        $classes = DanceClass::query()->with(self::CLASS_WITH)->where('active', true)
            ->whereNotIn('id', WaitlistEntry::query()->where('user_id', $student->id)->select('dance_class_id'))
            ->orderBy('weekday')->orderBy('starts_at')->orderBy('id')->get();
        $places = $this->places->of($classes);
        $roles = Enrolment::query()->where('user_id', $student->id)->whereNotNull('role')->with('danceClass')->orderBy('id')->get()
            ->mapWithKeys(fn (Enrolment $e) => [$e->danceClass->discipline_id => $e->role]);

        $full = [];
        foreach ($classes->reject(fn (DanceClass $c) => $this->hasPlace($student, $places[$c->id])) as $class) {
            $waits = $class->discipline->partnered
                ? array_values(array_filter(DanceRole::cases(), fn (DanceRole $r) => $this->full($student, $places[$class->id], $r)))
                : [];
            if ($waits !== [] || $this->full($student, $places[$class->id], null)) {
                $usual = $roles->get($class->discipline_id);
                $full[] = ['class' => $class, 'roles' => $waits, 'role' => in_array($usual, $waits, true) ? $usual : null];
            }
        }

        return $full;
    }

    /** A student puts themselves on the list of a class with no place for their role. Twice is once, with the last role. */
    public function join(User $student, DanceClass $class, ?string $role): WaitlistEntry
    {
        SwitchedOff::unless(Setting::current()->waitlist_join_enabled, __('waitlist.school_adds'));

        return $this->add($student, $class, $role, bySchool: false);
    }

    /** The school puts a student on the list of any class, full or not. */
    public function put(User $student, DanceClass $class, ?string $role): WaitlistEntry
    {
        return $this->add($student, $class, $role, bySchool: true);
    }

    private function add(User $student, DanceClass $class, ?string $role, bool $bySchool): WaitlistEntry
    {
        $role = $this->rules->roleFor($class, $role);

        return DB::transaction(function () use ($student, $class, $role, $bySchool) {
            // One at a time per student, and as they are now: a manager may have just enrolled or deactivated them.
            $student = User::lock($student->id)->findOrFail($student->id);
            $this->rules->assertEnrollable($student);
            $class = DanceClass::query()->with(self::CLASS_WITH)->findOrFail($class->id);
            abort_unless($class->active, 422, __('waitlist.class_ended'));

            $entry = WaitlistEntry::query()->where('user_id', $student->id)->where('dance_class_id', $class->id)->first();
            if ($entry && $entry->role?->value === $role) {
                return $entry;
            }
            $terms = $this->places->of(collect([$class]))[$class->id];
            abort_if($this->hasPlace($student, $terms), 422, __($bySchool ? 'waitlist.has_place' : 'waitlist.you_have_place', ['name' => $student->name]));
            $full = $this->full($student, $terms, $role === null ? null : DanceRole::from($role));
            abort_unless($full || $bySchool, 422, __('waitlist.not_full'));
            if ($entry) {
                $entry->update(['role' => $role, 'when_full' => $full]);

                return $entry;
            }

            return WaitlistEntry::query()->create([
                'user_id' => $student->id, 'dance_class_id' => $class->id, 'role' => $role, 'when_full' => $full, 'by_school' => $bySchool,
            ]);
        }, attempts: 3);
    }

    /** Whoever stays in the class to the end of the term after all waits no more, unless they still have no place in the next one. */
    public function leaveOnceIn(Enrolment $enrolment): void
    {
        $waiting = WaitlistEntry::query()->where('user_id', $enrolment->user_id)->where('dance_class_id', $enrolment->dance_class_id)->first();
        $class = $enrolment->danceClass;
        if ($waiting && $this->hasPlace($enrolment->user, $this->places->of(collect([$class]))[$class->id])) {
            $waiting->delete();
        }
    }

    /** Off the list; nothing happens to someone who is not on it any more. */
    public function leave(WaitlistEntry $entry): void
    {
        DB::transaction(fn () => WaitlistEntry::query()->whereKey($entry->id)->delete(), attempts: 3);
    }

    /**
     * Gives someone on the list a place, from the class's next date in that
     * term, with the checks of any other enrolment; a class that is full does
     * not stop it. With $tell, they are told.
     *
     * @return array{0: Enrolment, 1: Notice|null}
     */
    public function enrol(WaitlistEntry $entry, Term $term, ?string $role, bool $tell): array
    {
        abort_if($term->ends_on->lessThan($this->scheduler->today()), 422, __('waitlist.term_over', ['term' => $term->name]));
        $enrolment = DB::transaction(function () use ($entry, $term, $role) {
            $student = User::lock($entry->user_id)->findOrFail($entry->user_id);
            // They may have left the list, or another manager enrolled them, while this page was open. Held, so they can't leave now.
            $entry = WaitlistEntry::query()->whereKey($entry->id)->lockForUpdate()->first();
            abort_if($entry === null, 422, __('waitlist.gone', ['name' => $student->name]));

            return $this->enrolments->enrol($student, $entry->danceClass, $term, ['role' => $role ?? $entry->role?->value, 'from_waitlist' => true]);
        }, attempts: 3);
        $enrolment->load(['user', 'term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room']);
        $told = $tell ? $this->notices->tell($enrolment->user, new PlaceGiven($enrolment), NoticeGroup::Classes, 'waitlist_place') : null;

        return [$enrolment, $told];
    }

    /**
     * Do they have a place in the last of these terms? Someone who only is in
     * the class until this term ends can wait for the next one.
     *
     * @param  list<TermPlaces>  $terms
     */
    private function hasPlace(User $student, array $terms): bool
    {
        return $terms !== [] && end($terms)->has($student->id);
    }

    /**
     * Is there a term with no place for them in this role?
     *
     * @param  list<TermPlaces>  $terms
     */
    private function full(User $student, array $terms, ?DanceRole $role): bool
    {
        return collect($terms)->contains(fn (TermPlaces $t) => $t->freeFor($role) === 0 && ! $t->has($student->id));
    }
}
