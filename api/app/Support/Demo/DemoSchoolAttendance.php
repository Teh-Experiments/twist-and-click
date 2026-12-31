<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\StudentPause;
use App\Models\User;
use App\Support\Attendance\Rosters;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** Who missed which class in the example school, and who took their place. */
class DemoSchoolAttendance
{
    public function __construct(private readonly SchoolClock $clock, private readonly Rosters $rosters) {}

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
        foreach ($this->rosters->load($sessions) as $id => $r) {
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
        $today = $this->clock->today();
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
     * One of them away for an injury since last week.
     *
     * @param  Collection<int, User>  $students
     */
    public function pause(Collection $students): void
    {
        $today = $this->clock->today();
        StudentPause::query()->create([
            'user_id' => $students->last()->id,
            'starts_on' => $today->subWeek()->toDateString(),
            'ends_on' => $today->addWeeks(3)->toDateString(),
            'reason' => 'Lesión de tobillo',
        ]);
    }
}
