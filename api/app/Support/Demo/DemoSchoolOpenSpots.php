<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Level;
use App\Models\Room;
use App\Models\Setting;
use App\Models\User;
use App\Support\Attendance\Availability;
use App\Support\Attendance\OpenSpots;
use App\Support\Demo\Schools\DemoSchoolProfile;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Throwable;

/**
 * A partnered class of the example school (its own pick, such as Swingeando's
 * Lindy hop Intermediate) that starts in a few hours, so its notice deadline
 * has just passed: three leaders gave notice, so leader spots are open, and a
 * leader from a higher level has already taken one.
 */
class DemoSchoolOpenSpots
{
    public function __construct(
        private readonly SchoolClock $clock,
        private readonly SessionScheduler $scheduler,
        private readonly OpenSpots $spots,
        private readonly Availability $availability,
    ) {}

    /**
     * @param  Collection<int, User>  $students
     * @param  array<string, array<string, Level>>  $levels
     * @param  array<string, User>  $teachers  by first name
     */
    public function create(Collection $students, ?User $star, array $levels, DemoSchoolProfile $school, array $teachers): void
    {
        [$style, $levelName, $teacherNames] = $school->openSpotsClass();
        $level = $levels[$style][$levelName];
        $start = $this->start($star);

        $class = DanceClass::query()->create([
            'discipline_id' => $level->discipline_id,
            'level_id' => $level->id,
            'room_id' => $this->freeRoom($start, $school)->id,
            'weekday' => $start->dayOfWeekIso,
            'starts_at' => $start->format('H:i'),
            'duration_minutes' => 60,
        ]);
        $class->teachers()->attach(collect($teacherNames)->map(fn (string $n) => $teachers[$n]->id));
        $this->scheduler->syncClass($class);
        $session = ClassSession::query()->where('dance_class_id', $class->id)->where('date', $start->toDateString())->first();
        if (! $session) {
            return;
        }

        $this->threeLeadersAway($session, $this->roster($session, $students, $star));
        $this->oneSpotTaken($session, $level, $star);
        if ($star && $this->spots->refusal($star, $session, DanceRole::Leader->value) !== null) {
            $this->letThemTakeOne($star, $session, $level, $start);
        }
    }

    /** As late as the notice window allows, so the spots stay open for a while. */
    private function start(?User $star): CarbonImmutable
    {
        $now = CarbonImmutable::now($this->clock->timezone());
        $start = $now->addHours(Setting::current()->absence_notice_hours)->subMinutes(15);
        $start = $start->setTime($start->hour, intdiv($start->minute, 15) * 15);
        if ($start->format('H:i') > '23:00') {
            $start = $start->setTime(23, 0);
        }
        // Earlier when the student who logs in has a class then: they could not take the spot.
        $theirs = $star?->enrolments()->with('danceClass')->where('term_id', $this->clock->currentTerm()?->id)->get()->pluck('danceClass') ?? collect();
        while ($theirs->contains(fn (DanceClass $c) => $this->overlaps($c, $start)) && $start->subMinutes(15) > $now->addMinutes(15)) {
            $start = $start->subMinutes(15);
        }

        return $start;
    }

    private function freeRoom(CarbonImmutable $start, DemoSchoolProfile $school): Room
    {
        $busy = DanceClass::query()->get()->filter(fn (DanceClass $c) => $this->overlaps($c, $start))->pluck('room_id');

        return Room::query()->whereNotIn('id', $busy)->orderBy('id')->first()
            ?? Room::query()->create(['name' => $school->spareRoom(), 'capacity' => 20]);
    }

    /**
     * Five leaders and five followers with nothing else at that time, first those with no other class that day.
     *
     * @param  Collection<int, User>  $students
     * @return Collection<int, Enrolment>
     */
    private function roster(ClassSession $session, Collection $students, ?User $star): Collection
    {
        $thatDay = Enrolment::query()->where('term_id', $session->term_id)
            ->whereHas('danceClass', fn ($q) => $q->where('weekday', $session->date->dayOfWeekIso))
            ->pluck('user_id')->unique()->flip();
        $taken = $this->availability->unavailable($session, $students->pluck('id')->all());

        return $students
            ->reject(fn (User $u) => $u->is($star) || isset($taken[$u->id]))
            ->sortBy(fn (User $u) => isset($thatDay[$u->id]) ? 1 : 0)
            ->take(10)
            ->values()
            ->map(fn (User $u, int $i) => Enrolment::query()->create([
                'user_id' => $u->id,
                'dance_class_id' => $session->dance_class_id,
                'term_id' => $session->term_id,
                'role' => $i % 2 ? DanceRole::Follower : DanceRole::Leader,
            ]));
    }

    /**
     * Two gave notice in time and one late.
     *
     * @param  Collection<int, Enrolment>  $roster
     */
    private function threeLeadersAway(ClassSession $session, Collection $roster): void
    {
        $deadline = $session->starts_at->subHours(Setting::current()->absence_notice_hours);
        $roster->where('role', DanceRole::Leader)->take(3)->values()->each(fn (Enrolment $e, int $i) => Absence::query()->create([
            'user_id' => $e->user_id,
            'class_session_id' => $session->id,
            'noticed_at' => $i < 2 ? $deadline->subHours(20 + $i) : $deadline->addMinutes(5),
            'late' => $i === 2,
        ]));
    }

    /** A leader from a higher level covers one of the spots. */
    private function oneSpotTaken(ClassSession $session, Level $level, ?User $star): void
    {
        $helpers = Enrolment::query()
            ->where('term_id', $session->term_id)
            ->whereIn('role', [DanceRole::Leader->value, DanceRole::Both->value])
            ->whereIn('dance_class_id', $this->higherClasses($level)->select('id'))
            ->when($star, fn ($q) => $q->where('user_id', '!=', $star->id))
            ->with('user')
            ->orderBy('id')
            ->get();
        foreach ($helpers as $helper) {
            try {
                $this->spots->claim($helper->user, $session);

                return;
            } catch (Throwable) {
                // Busy at that time or already in the class: try the next one.
            }
        }
    }

    /** The student who can log in joins the class one level up, so they can take one of the spots left. */
    private function letThemTakeOne(User $star, ClassSession $session, Level $level, CarbonImmutable $start): void
    {
        $advanced = $this->higherClasses($level)->with('level')->get()
            ->reject(fn (DanceClass $c) => $this->overlaps($c, $start))
            ->sortBy(fn (DanceClass $c) => abs($c->level->position - $level->position - 1))->first();
        if (! $advanced) {
            return;
        }
        $mine = Enrolment::query()->firstOrNew(
            ['user_id' => $star->id, 'dance_class_id' => $advanced->id, 'term_id' => $session->term_id],
        );
        $mine->role = $mine->exists && $mine->role === DanceRole::Follower ? DanceRole::Both : ($mine->role ?? DanceRole::Leader);
        $mine->save();
    }

    /** @return Builder<DanceClass> the classes of the same style above this level */
    private function higherClasses(Level $level): Builder
    {
        return DanceClass::query()->where('discipline_id', $level->discipline_id)
            ->whereHas('level', fn ($q) => $q->where('position', '>', $level->position));
    }

    /** Is this class on at some point of the hour that begins then? */
    private function overlaps(DanceClass $class, CarbonImmutable $start): bool
    {
        $begins = $start->setTimeFromTimeString($class->starts_at);

        return $class->weekday === $start->dayOfWeekIso
            && $begins < $start->addHour()
            && $start < $begins->addMinutes($class->duration_minutes);
    }
}
