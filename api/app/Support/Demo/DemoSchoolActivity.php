<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Models\Absence;
use App\Models\Challenge;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Level;
use App\Models\RenewalAnswer;
use App\Models\Room;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Availability;
use App\Support\Attendance\OpenSpots;
use App\Support\Attendance\SessionRoster;
use App\Support\Demo\Schools\DemoSchoolProfile;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Throwable;

/**
 * The example school's activity: absences and covered spots in the classes
 * already held, notices for the coming week, and a class starting soon with
 * open spots, a challenge for the whole school and one student on a pause.
 * DemoSchool calls it once the classes and enrolments exist.
 */
class DemoSchoolActivity
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly SessionRoster $roster,
        private readonly OpenSpots $spots,
        private readonly Availability $availability,
    ) {}

    /** About one in ten students missed each class already held; a third of them told the school late. */
    public function pastAbsences(): void
    {
        $sessions = ClassSession::query()->where('status', 'scheduled')->where('starts_at', '<', CarbonImmutable::now())->get();
        $enrolments = Enrolment::query()->get()->groupBy(fn (Enrolment $e) => $e->dance_class_id.'-'.$e->term_id);
        $row = DemoRows::of(ClassSession::class);
        $classRow = DemoRows::of(DanceClass::class);
        $userRow = DemoRows::of(User::class);

        foreach ($sessions as $session) {
            foreach ($enrolments->get($session->dance_class_id.'-'.$session->term_id, []) as $enrolment) {
                $hash = crc32($row[$session->id].'-'.$userRow[$enrolment->user_id]);
                if ($hash % 100 >= 9 + $classRow[$session->dance_class_id] % 4) {
                    continue;
                }
                $late = $hash % 3 === 0;
                Absence::query()->create([
                    'user_id' => $enrolment->user_id,
                    'class_session_id' => $session->id,
                    'noticed_at' => $session->starts_at->subHours($late ? 1 : 26),
                    'late' => $late,
                ]);
            }
        }
    }

    /** In about half of the past unbalanced partnered sessions, a student from another class covered a spot. */
    public function pastSpotClaims(): void
    {
        $sessions = ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level'])
            ->where('status', 'scheduled')
            ->where('starts_at', '<', CarbonImmutable::now())
            ->whereHas('danceClass.discipline', fn ($q) => $q->where('partnered', true))
            ->get();

        $row = DemoRows::of(ClassSession::class);
        foreach ($this->roster->load($sessions) as $id => $r) {
            $session = $r->session;
            $missing = $r->counts()->missing;
            if (! $missing || $row[$id] % 2) {
                continue;
            }
            $helper = Enrolment::query()
                ->where('term_id', $session->term_id)
                ->whereIn('role', [$missing['role'], DanceRole::Both->value])
                ->whereNotIn('user_id', $r->enrolments->pluck('user_id'))
                ->whereHas('danceClass', fn ($q) => $q->where('discipline_id', $session->danceClass->discipline_id)
                    ->whereHas('level', fn ($l) => $l->where('position', '>=', $session->danceClass->level->position)))
                ->orderBy('id')
                ->first();
            if ($helper) {
                SpotClaim::query()->create([
                    'user_id' => $helper->user_id,
                    'class_session_id' => $id,
                    'role' => $missing['role'],
                    'claimed_at' => $session->starts_at->subHours(2),
                ]);
            }
        }
    }

    /** A few notices in the coming week, some in time and some late. */
    public function upcomingNotices(): void
    {
        $today = $this->scheduler->today();
        $sessions = ClassSession::query()
            ->where('status', 'scheduled')
            ->where('starts_at', '>=', CarbonImmutable::now())
            ->whereBetween('date', [$today->toDateString(), $today->addDays(6)->toDateString()])
            ->get();

        foreach ($sessions as $i => $session) {
            $enrolments = Enrolment::query()
                ->where('dance_class_id', $session->dance_class_id)
                ->where('term_id', $session->term_id)
                ->orderBy('id')
                ->get();
            foreach ($enrolments->slice($i % 3, 1 + $i % 2)->values() as $n => $enrolment) {
                $late = (bool) ($n % 2);
                Absence::query()->firstOrCreate(
                    ['user_id' => $enrolment->user_id, 'class_session_id' => $session->id],
                    ['noticed_at' => CarbonImmutable::now(), 'late' => $late],
                );
            }
        }
    }

    /**
     * A partnered class (the school's pick, such as Swingeando's Lindy hop
     * Intermediate) that starts in a few hours, so its notice deadline has
     * just passed: three leaders gave notice, so leader spots are open, and a
     * leader from a higher level has already taken one.
     *
     * @param  Collection<int, User>  $students
     * @param  array<string, array<string, Level>>  $levels
     * @param  array<string, User>  $teachers  by first name
     */
    public function openSpotsNow(Collection $students, ?User $devStudent, array $levels, DemoSchoolProfile $school, array $teachers): void
    {
        $hours = Setting::current()->absence_notice_hours;
        $now = CarbonImmutable::now($this->scheduler->timezone());
        // As late as the window allows, so the spots stay open for a while.
        $start = $now->addHours($hours)->subMinutes(15);
        $start = $start->setTime($start->hour, intdiv($start->minute, 15) * 15);
        if ($start->format('H:i') > '23:00') {
            $start = $start->setTime(23, 0);
        }
        // Earlier when the student who logs in has a class then: they could not take the spot.
        $theirs = $devStudent?->enrolments()->with('danceClass')->where('term_id', $this->scheduler->currentTerm()?->id)->get()->pluck('danceClass') ?? collect();
        while ($theirs->contains(fn (DanceClass $c) => $this->overlaps($c, $start)) && $start->subMinutes(15) > $now->addMinutes(15)) {
            $start = $start->subMinutes(15);
        }
        [$style, $levelName, $teacherNames] = $school->openSpotsClass();
        $level = $levels[$style][$levelName];
        $weekday = $start->dayOfWeekIso;
        $time = $start->format('H:i');

        $busy = fn (Room $room) => DanceClass::query()->where('room_id', $room->id)->get()
            ->contains(fn (DanceClass $c) => $this->overlaps($c, $start));
        $room = Room::query()->orderBy('id')->get()->first(fn (Room $r) => ! $busy($r))
            ?? Room::query()->create(['name' => $school->spareRoom(), 'capacity' => 20]);

        $class = DanceClass::query()->create([
            'discipline_id' => $level->discipline_id,
            'level_id' => $level->id,
            'room_id' => $room->id,
            'weekday' => $weekday,
            'starts_at' => $time,
            'duration_minutes' => 60,
        ]);
        $class->teachers()->attach(collect($teacherNames)->map(fn (string $n) => $teachers[$n]->id));
        $this->scheduler->syncClass($class);
        $session = ClassSession::query()->where('dance_class_id', $class->id)->where('date', $start->toDateString())->first();
        if (! $session) {
            return;
        }

        // Five leaders and five followers with nothing else at that time, first those with no other class that day.
        $thatDay = Enrolment::query()->where('term_id', $session->term_id)
            ->whereHas('danceClass', fn ($q) => $q->where('weekday', $weekday))
            ->pluck('user_id')->unique()->flip();
        $taken = $this->availability->unavailable($session, $students->pluck('id')->all());
        $free = $students
            ->reject(fn (User $u) => $u->is($devStudent) || isset($taken[$u->id]))
            ->sortBy(fn (User $u) => isset($thatDay[$u->id]) ? 1 : 0)
            ->take(10)
            ->values();
        $roster = $free->map(fn (User $u, int $i) => Enrolment::query()->create([
            'user_id' => $u->id,
            'dance_class_id' => $class->id,
            'term_id' => $session->term_id,
            'role' => $i % 2 ? DanceRole::Follower : DanceRole::Leader,
        ]));

        $deadline = $session->starts_at->subHours($hours);
        $roster->where('role', DanceRole::Leader)->take(3)->values()->each(fn (Enrolment $e, int $i) => Absence::query()->create([
            'user_id' => $e->user_id,
            'class_session_id' => $session->id,
            'noticed_at' => $i < 2 ? $deadline->subHours(20 + $i) : $deadline->addMinutes(5),
            'late' => $i === 2,
        ]));

        // A leader from a higher level covers one of the spots.
        $helpers = Enrolment::query()
            ->where('term_id', $session->term_id)
            ->whereIn('role', [DanceRole::Leader->value, DanceRole::Both->value])
            ->whereHas('danceClass', fn ($q) => $q->where('discipline_id', $level->discipline_id)
                ->whereHas('level', fn ($l) => $l->where('position', '>', $level->position)))
            ->when($devStudent, fn ($q) => $q->where('user_id', '!=', $devStudent->id))
            ->with('user')
            ->orderBy('id')
            ->get();
        foreach ($helpers as $helper) {
            try {
                $this->spots->claim($helper->user, $session);
                break;
            } catch (Throwable) {
                // Busy at that time or already in the class: try the next one.
            }
        }

        // The local test student can take one of the remaining spots.
        if ($devStudent && $this->spots->refusal($devStudent, $session, DanceRole::Leader->value) !== null) {
            // Through the class one level up, so they qualify.
            $advanced = DanceClass::query()->where('discipline_id', $level->discipline_id)
                ->whereHas('level', fn ($l) => $l->where('position', '>', $level->position))
                ->with('level')->get()->reject(fn (DanceClass $c) => $this->overlaps($c, $start))
                ->sortBy(fn (DanceClass $c) => abs($c->level->position - $level->position - 1))->first();
            if (! $advanced) {
                return;
            }
            $mine = Enrolment::query()->firstOrNew(
                ['user_id' => $devStudent->id, 'dance_class_id' => $advanced->id, 'term_id' => $session->term_id],
            );
            $mine->role = $mine->exists && $mine->role === DanceRole::Follower ? DanceRole::Both : ($mine->role ?? DanceRole::Leader);
            $mine->save();
        }
    }

    /** Is this class on at some point of the hour that begins then? */
    private function overlaps(DanceClass $class, CarbonImmutable $start): bool
    {
        $begins = $start->setTimeFromTimeString($class->starts_at);

        return $class->weekday === $start->dayOfWeekIso
            && $begins < $start->addHour()
            && $start < $begins->addMinutes($class->duration_minutes);
    }

    /**
     * A challenge for the whole school this term, one student away for an injury
     * since last week, and renewals under way: about two in three students
     * already in the next term, and some of the rest marked as going on or
     * leaving, so the guide to change terms has a bit of everything.
     *
     * @param  Collection<int, User>  $students
     */
    public function engagement(Collection $students): void
    {
        $term = $this->scheduler->currentTerm();
        Challenge::query()->create([
            'title' => 'Reto del trimestre',
            'target' => 1000,
            'starts_on' => $term->starts_on->toDateString(),
            'ends_on' => $term->ends_on->toDateString(),
        ]);

        $today = CarbonImmutable::now($this->scheduler->timezone());
        StudentPause::query()->create([
            'user_id' => $students->last()->id,
            'starts_on' => $today->subWeek()->toDateString(),
            'ends_on' => $today->addWeeks(3)->toDateString(),
            'reason' => 'Lesión de tobillo',
        ]);

        $next = Term::query()->where('starts_on', '>', $term->ends_on->toDateString())->orderBy('starts_on')->first();
        $userRow = DemoRows::of(User::class);
        Enrolment::query()->where('term_id', $term->id)->toTermEnd()->get()
            ->filter(fn (Enrolment $e) => crc32('renew-'.$userRow[$e->user_id]) % 3 !== 0)
            ->each(fn (Enrolment $e) => $next?->enrolments()->create($e->only(['user_id', 'dance_class_id', 'role', 'price_unit'])));
        Enrolment::query()->where('term_id', $term->id)->toTermEnd()->distinct()->pluck('user_id')
            ->filter(fn (int $id) => crc32('renew-'.$userRow[$id]) % 3 === 0 && crc32('answer-'.$userRow[$id]) % 2 === 0)
            ->each(fn (int $id) => RenewalAnswer::query()->create([
                'term_id' => $term->id, 'user_id' => $id, 'going_on' => crc32('stays-'.$userRow[$id]) % 3 !== 0,
            ]));
    }
}
