<?php

namespace App\Support\Demo;

use App\Enums\Role;
use App\Enums\TeacherScope;
use App\Enums\TermPeriod;
use App\Models\Challenge;
use App\Models\ClassScheduleChange;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Event;
use App\Models\Holiday;
use App\Models\Level;
use App\Models\RecoveryUse;
use App\Models\Room;
use App\Models\SessionRecap;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Demo\Schools\DemoEvents;
use App\Support\Demo\Schools\DemoRecaps;
use App\Support\Demo\Schools\DemoSchoolProfile;
use App\Support\Demo\Schools\DemoSchools;
use App\Support\Demo\Schools\Swingeando;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * An example school to explore the app with, one of three (DemoSchools):
 * Swingeando (the app's own), Bosque Swing or Cabaret Swing. Each
 * brings its name, skin, rooms, styles and levels, teachers, timetable,
 * terms, prices and holidays (DemoSchoolProfile); they all get a year of
 * history: three terms before this one and the next, the classes already
 * held with some absences and covered spots, a few notices for the coming
 * week, a class starting in a few hours with open spots right now (one
 * already covered), a challenge for the whole school, one student on a
 * pause and recap videos of some recent classes.
 *
 * "Demo" is two things here. This one, the example school, can be in a real
 * school's database, beside its own data, until a manager removes it
 * (settings.demo_data). The public demo (DemoMode, DemoCopies) is a website to
 * try the app on, and never in a school's: it is filled with this one.
 *
 * It needs no developer tools, so the install wizard can offer it. The demo
 * students' and teachers' addresses end in @demo.example and they cannot
 * log in. What it creates is remembered in the settings so remove() can
 * take it all out again without touching anything the school added later.
 */
class DemoSchool
{
    public const EMAIL_DOMAIN = 'demo.example';

    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly DemoSchoolActivity $activity,
        private readonly DemoSchoolHistory $history,
        private readonly DemoSchoolEnrolments $enrolments,
    ) {}

    /**
     * @param  User|null  $student  an extra student who can log in (local development)
     * @param  User|null  $teacher  a teacher who can log in, given the classes of the school's login teacher
     * @param  DemoSchoolProfile|null  $school  which school; the configured one (DANCE_DEMO_SCHOOL) when empty
     */
    public function build(?User $student = null, ?User $teacher = null, ?DemoSchoolProfile $school = null): void
    {
        $school ??= DemoSchools::configured();

        DB::transaction(function () use ($student, $teacher, $school) {
            $levels = $this->disciplines($school);
            $rooms = collect($school->rooms())->map(fn (int $capacity, string $name) => Room::query()->create(['name' => $name, 'capacity' => $capacity]));

            $teachers = $this->teachers($school, $teacher);
            $classes = [];
            foreach ($school->timetable() as [$discipline, $level, $room, $weekday, $start, $minutes, $names]) {
                $classes[] = $class = DanceClass::query()->create([
                    'discipline_id' => $levels[$discipline][$level]->discipline_id,
                    'level_id' => $levels[$discipline][$level]->id,
                    'room_id' => $rooms[$room]->id,
                    'weekday' => $weekday,
                    'starts_at' => $start,
                    'duration_minutes' => $minutes,
                ]);
                $class->teachers()->attach(collect($names)->map(fn (string $n) => $teachers[$n]->id));
                $class->setRelation('level', $levels[$discipline][$level]);
            }

            // Three terms before this one, this one and the next, with the school's prices.
            $today = CarbonImmutable::now($this->scheduler->timezone());
            $terms = [];
            foreach ($school->terms($today) as $t) {
                $terms[] = $term = Term::query()->create([
                    'name' => $t['name'],
                    'starts_on' => $t['starts_on']->toDateString(),
                    'ends_on' => $t['ends_on']->toDateString(),
                    'period' => TermPeriod::Quarterly,
                ]);
                $school->priceTerm($term, $classes);
            }
            $past = array_slice($terms, 0, DemoSchoolHistory::TERMS);

            // Holidays, but none in the coming week, so the demo always has classes to show.
            foreach ($school->holidays($today) as [$name, $first, $last]) {
                if ($first->toDateString() <= $today->addWeek()->toDateString() && $last->toDateString() >= $today->toDateString()) {
                    continue;
                }
                Holiday::query()->create(['name' => $name, 'starts_on' => $first->toDateString(), 'ends_on' => $last->toDateString()]);
            }

            // Build the sessions from the start of the first term, so there is
            // a history of classes already held for the statistics.
            $realNow = CarbonImmutable::hasTestNow() ? CarbonImmutable::now() : null;
            CarbonImmutable::setTestNow(CarbonImmutable::parse($terms[0]->starts_on->toDateString(), $this->scheduler->timezone())->utc()->addHours(12));
            $this->scheduler->syncAll();
            CarbonImmutable::setTestNow($realNow);

            $students = $this->students($school);
            if ($student) {
                $students->prepend($student);
            }
            $current = $this->scheduler->currentTerm();
            if ($school instanceof Swingeando) {
                $this->enrolments->fill($students, $current, $school);
            } else {
                $this->enrolments->spread($students, $current, $school, $student);
            }
            if ($student) {
                $this->history->oneLevelPerStyle($student, $current);
            }
            $this->history->enrol($current, $past, $student);
            if ($student) {
                $this->history->otherRole($student, $current);
            }
            $this->activity->pastAbsences();
            $this->activity->pastSpotClaims();
            if ($student) {
                $this->history->tidy($student, $past);
            }
            $this->activity->upcomingNotices();
            $this->activity->openSpotsNow($students, $student, $levels, $school, $teachers);
            $this->activity->engagement($students);
            (new DemoSchoolCouples)->create($current, $student);
            (new DemoSchoolVisitors)->create($current);
            (new DemoSchoolWaitlist)->create($students, $current, $student);
            (new DemoSchoolBoard)->create($current, $student);
            (new DemoEvents)->create($school->events($today), $rooms, CarbonImmutable::now());
            $recapsSwitchedOn = (new DemoRecaps)->create($student);

            Setting::current()->update(['demo_data' => [
                'created_at' => CarbonImmutable::now()->toIso8601String(),
                'school' => $school->key(),
                'recaps_switched_on' => $recapsSwitchedOn,
                'max_ids' => collect([Discipline::class, Room::class, Term::class, Holiday::class, DanceClass::class, Challenge::class, Event::class])
                    ->mapWithKeys(fn ($model) => [class_basename($model) => (int) $model::query()->max('id')])
                    ->all(),
            ]]);
        });
    }

    public function isLoaded(): bool
    {
        return ! empty(Setting::current()->demo_data);
    }

    /**
     * How many of the school's own students are in the example's classes or
     * terms: remove() takes those enrolments and their attendance too.
     */
    public function ownStudents(): int
    {
        $max = Setting::current()->demo_data['max_ids'] ?? null;
        if ($max === null) {
            return 0;
        }

        return Enrolment::query()
            ->where(fn (Builder $q) => $q->where('term_id', '<=', $max['Term'])->orWhere('dance_class_id', '<=', $max['DanceClass']))
            ->whereRelation('user', 'email', 'not like', '%@'.self::EMAIL_DOMAIN)
            ->distinct()->count('user_id');
    }

    /**
     * Removes everything build() created, and the demo students and teachers,
     * except the disciplines and rooms that a class of the school's own uses.
     */
    public function remove(): void
    {
        $demo = Setting::current()->demo_data;
        if (empty($demo['max_ids'])) {
            return;
        }
        $max = $demo['max_ids'];

        DB::transaction(function () use ($max, $demo) {
            User::query()->whereIn('role', [Role::Student->value, Role::Teacher->value])
                ->where('email', 'like', '%@'.self::EMAIL_DOMAIN)->delete();
            // Sessions, enrolments, couples, absences and spot claims go with their class or term.
            DanceClass::query()->where('id', '<=', $max['DanceClass'])->delete();
            Term::query()->where('id', '<=', $max['Term'])->delete();
            // Demo data loaded before challenges existed lists none; pauses go with their student.
            Challenge::query()->where('id', '<=', $max['Challenge'] ?? 0)->delete();
            // Dates and posters go with their event.
            Event::query()->where('id', '<=', $max['Event'] ?? 0)->delete();
            RecoveryUse::query()->where('note', DemoSchoolHistory::RECOVERY_NOTE)->delete();
            Holiday::query()->where('id', '<=', $max['Holiday'])->delete();
            // The school may have made classes of its own with these: they keep them.
            Discipline::query()->where('id', '<=', $max['Discipline'])->whereDoesntHave('classes')
                // Nor one they were of when a date was held.
                ->whereDoesntHave('levels', fn ($q) => $q->has('keptDates'))->delete();
            Room::query()->where('id', '<=', $max['Room'])->whereDoesntHave('classes')
                ->whereNotIn('id', ClassScheduleChange::query()->select('room_id'))
                ->whereNotIn('id', ClassSession::query()->whereNotNull('room_id')->select('room_id'))
                ->whereNotIn('id', ClassSession::query()->whereNotNull('own_room_id')->select('own_room_id'))
                ->delete();
            // Videos stay on if the school has added its own since; notes don't need them on.
            $recapsOff = ($demo['recaps_switched_on'] ?? false) && SessionRecap::query()->whereNotNull('file')->doesntExist();
            Setting::current()->update(['demo_data' => null] + ($recapsOff ? ['recaps_enabled' => false] : []));
        });
    }

    /** @return array<string, array<string, Level>> */
    private function disciplines(DemoSchoolProfile $school): array
    {
        $levels = [];
        foreach ($school->disciplines() as $name => [$partnered, $levelNames]) {
            $discipline = Discipline::query()->create([
                'name' => $name,
                'partnered' => $partnered,
                'colour' => $school->disciplineColours()[$name] ?? null,
            ]);
            foreach ($levelNames as $i => $levelName) {
                $levels[$name][$levelName] = $discipline->levels()->create(['name' => $levelName, 'position' => $i + 1]);
            }
        }

        return $levels;
    }

    /**
     * The school's teachers, who cannot log in, except its login teacher
     * when a teacher who can is given: they get that teacher's classes.
     *
     * @return array<string, User> by first name
     */
    private function teachers(DemoSchoolProfile $school, ?User $teacher): array
    {
        $password = Hash::make(Str::random(40));
        $teachers = [];
        foreach ($school->teachers() as $name) {
            $teachers[$name] = $name === $school->loginTeacher() && $teacher ? $teacher : User::query()->create([
                'name' => $name,
                'email' => Str::slug($name).'.teacher@'.self::EMAIL_DOMAIN,
                'password' => $password,
                'role' => Role::Teacher,
                'teacher_scope' => TeacherScope::Assigned,
            ]);
        }

        return $teachers;
    }

    /** @return Collection<int, User> */
    private function students(DemoSchoolProfile $school): Collection
    {
        // They cannot log in: nobody knows this password.
        $password = Hash::make(Str::random(40));

        return collect($school->studentNames())->map(fn (string $name) => User::query()->create([
            'name' => $name,
            'email' => Str::slug($name, '.').'@'.self::EMAIL_DOMAIN,
            'password' => $password,
            'role' => Role::Student,
            'active' => true,
        ]));
    }
}
