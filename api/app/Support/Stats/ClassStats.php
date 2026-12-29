<?php

namespace App\Support\Stats;

use App\Enums\DanceRole;
use App\Enums\SessionStatus;
use App\Http\Resources\ClassSummary;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\AttendanceCache;
use App\Support\Attendance\OpenSpots;
use App\Support\Attendance\SessionRoster;
use App\Support\Schedule\PastTimes;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;

/**
 * Statistics of one weekly class in a term. Attendance comes from absence
 * notices, as on the term statistics; only sessions already started count.
 */
class ClassStats
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly SessionRoster $roster,
        private readonly OpenSpots $spots,
        private readonly AttendanceCache $cache,
        private readonly PastTimes $past,
    ) {}

    /**
     * Every session held, with its absences, balance and open spots, and
     * every student who was enrolled, with their own attendance, plus who
     * came to cover open spots. The counts are kept until something they
     * count from changes; names are read fresh.
     *
     * @return array{
     *     term: array{id: int, name: string},
     *     class: ClassSummary,
     *     partnered: bool,
     *     enrolled: int,
     *     sessions_planned: int,
     *     sessions_cancelled: int,
     *     totals: array{sessions: int, expected: int, absences: int, in_time: int, late: int, spots_offered: int, spots_taken: int, unbalanced: int, attendance: float|null},
     *     sessions: list<array{id: int, date: string, start: string, expected: int, coming: int, absences: int, in_time: int, late: int, leaders: int|null, followers: int|null, both: int|null, spots_offered: int, spots_taken: int, visitors: int, missing: array{role: 'leader'|'follower', count: int}|null}>,
     *     students: list<array{user_id: int, name: string, deleted: bool, active: bool, role: 'leader'|'follower'|'both'|null, joined_on: string|null, left_on: string|null, attendance: float|null, sessions: int, absences: int, in_time: int, late: int}>,
     *     coverers: list<array{user_id: int, name: string, deleted: bool, taken: int, leader: int, follower: int}>
     * }
     */
    public function of(DanceClass $class, Term $term): array
    {
        $class->load(['discipline', 'level', 'room']);
        $counted = $this->counted($class, $term);

        $day = $this->scheduler->referenceDay($term);
        // As it was, in a term that is over.
        $was = $this->past->of($class, $term);

        return [
            'term' => ['id' => $term->id, 'name' => $term->name],
            'class' => ClassSummary::of($was),
            'partnered' => $was->discipline->partnered,
            'enrolled' => Enrolment::query()->where('dance_class_id', $class->id)->where('term_id', $term->id)->covering($day)->distinct()->count('user_id'),
            'sessions_planned' => $counted['planned'],
            'sessions_cancelled' => $counted['cancelled'],
            'totals' => $counted['totals'],
            'sessions' => $counted['sessions'],
            /** @var list<array{user_id: int, name: string, deleted: bool, active: bool, role: 'leader'|'follower'|'both'|null, joined_on: string|null, left_on: string|null, attendance: float|null, sessions: int, absences: int, in_time: int, late: int}> */
            'students' => $this->students($class, $term, $counted['students']),
            'coverers' => $this->coverers($counted['coverers']),
        ];
    }

    /**
     * Everyone enrolled in the term, even if no session has been held for
     * them yet, with their own attendance; the most absences first.
     *
     * @param  array<int, array{sessions: int, absences: int, in_time: int, late: int}>  $tallies  by user id
     * @return list<array{user_id: int, name: string, deleted: bool, active: bool, role: 'leader'|'follower'|'both'|null, joined_on: string|null, left_on: string|null, attendance: float|null, sessions: int, absences: int, in_time: int, late: int}>
     */
    private function students(DanceClass $class, Term $term, array $tallies): array
    {
        $enrolments = Enrolment::query()->with('user:id,name,active,erased_at')
            ->where('dance_class_id', $class->id)->where('term_id', $term->id)
            ->orderBy('starts_on')->get()->groupBy('user_id');

        $rows = [];
        foreach ($enrolments as $userId => $spans) {
            $first = $spans->firstOrFail();
            $last = $spans->last();
            $mine = $tallies[$userId] ?? ['sessions' => 0, 'absences' => 0, 'in_time' => 0, 'late' => 0];

            $rows[] = [
                'user_id' => (int) $userId,
                'name' => $last->user->name,
                // Their data was deleted: they have no page to go to.
                'deleted' => $last->user->erased_at !== null,
                'active' => (bool) $last->user->active,
                'role' => $last->role?->value,
                // Set when they joined after the term began or left before it ended.
                'joined_on' => $first->starts_on?->greaterThan($term->starts_on) ? $first->starts_on->toDateString() : null,
                'left_on' => $last->ends_on?->lessThan($term->ends_on) ? $last->ends_on->toDateString() : null,
                'attendance' => $mine['sessions'] ? round(($mine['sessions'] - $mine['absences']) / $mine['sessions'], 4) : null,
            ] + $mine;
        }
        usort($rows, fn (array $a, array $b) => [$b['absences'], $a['name']] <=> [$a['absences'], $b['name']]);

        return $rows;
    }

    /**
     * Students from other classes who took an open spot, the most first.
     *
     * @param  array<int, array{taken: int, leader: int, follower: int}>  $tallies  by user id
     * @return list<array{user_id: int, name: string, deleted: bool, taken: int, leader: int, follower: int}>
     */
    private function coverers(array $tallies): array
    {
        $people = User::query()->whereIn('id', array_keys($tallies))->get(['id', 'name', 'erased_at'])->keyBy('id');
        $rows = [];
        foreach ($tallies as $id => $r) {
            // The casts are for the API docs (Scramble), which cannot read the tallies' types.
            $rows[] = ['user_id' => (int) $id, 'name' => (string) ($people->get($id)->name ?? '?'), 'deleted' => $people->get($id)?->erased_at !== null, 'taken' => (int) $r['taken'], 'leader' => (int) $r['leader'], 'follower' => (int) $r['follower']];
        }
        usort($rows, fn (array $a, array $b) => [$b['taken'], $a['name']] <=> [$a['taken'], $b['name']]);

        return $rows;
    }

    /**
     * The counts kept in the cache, or freshly counted.
     *
     * @return array{
     *     planned: int,
     *     cancelled: int,
     *     totals: array{sessions: int, expected: int, absences: int, in_time: int, late: int, spots_offered: int, spots_taken: int, unbalanced: int, attendance: float|null},
     *     sessions: list<array{id: int, date: string, start: string, expected: int, coming: int, absences: int, in_time: int, late: int, leaders: int|null, followers: int|null, both: int|null, spots_offered: int, spots_taken: int, visitors: int, missing: array{role: 'leader'|'follower', count: int}|null}>,
     *     students: array<int, array{sessions: int, absences: int, in_time: int, late: int}>,
     *     coverers: array<int, array{taken: int, leader: int, follower: int}>
     * }
     */
    private function counted(DanceClass $class, Term $term): array
    {
        return $this->cache->remember("class-stats:{$class->id}-{$term->id}", fn () => $this->count($class, $term));
    }

    /**
     * @return array{
     *     planned: int,
     *     cancelled: int,
     *     totals: array{sessions: int, expected: int, absences: int, in_time: int, late: int, spots_offered: int, spots_taken: int, unbalanced: int, attendance: float|null},
     *     sessions: list<array{id: int, date: string, start: string, expected: int, coming: int, absences: int, in_time: int, late: int, leaders: int|null, followers: int|null, both: int|null, spots_offered: int, spots_taken: int, visitors: int, missing: array{role: 'leader'|'follower', count: int}|null}>,
     *     students: array<int, array{sessions: int, absences: int, in_time: int, late: int}>,
     *     coverers: array<int, array{taken: int, leader: int, follower: int}>
     * }
     */
    private function count(DanceClass $class, Term $term): array
    {
        $spotsFrom = $this->spots->from();
        $tz = $this->scheduler->timezone();

        $all = ClassSession::query()->where('dance_class_id', $class->id)->where('term_id', $term->id)->orderBy('starts_at')->get();
        $held = $all->filter(fn (ClassSession $s) => $s->status === SessionStatus::Scheduled && $s->starts_at->lessThanOrEqualTo(CarbonImmutable::now()))->values();
        $held->each(fn (ClassSession $s) => $s->setRelation('danceClass', $class));
        $rosters = $this->roster->load($held);

        $rows = [];
        $students = [];
        $coverers = [];
        $totals = ['sessions' => 0, 'expected' => 0, 'absences' => 0, 'in_time' => 0, 'late' => 0, 'spots_offered' => 0, 'spots_taken' => 0, 'unbalanced' => 0];
        foreach ($held as $s) {
            $r = $rosters[$s->id];
            $counts = $r->counts();
            $partnered = $s->danceClass->discipline->partnered;
            $absent = $counts->absent->total;
            $late = $counts->late;
            $taken = $counts->claimed->total;
            $offered = $r->spotsOffered($counts, $spotsFrom);

            $rows[] = [
                'id' => $s->id,
                'date' => $s->date->toDateString(),
                'start' => $s->starts_at->setTimezone($tz)->format('H:i'),
                'expected' => $counts->enrolled->total,
                'coming' => $counts->coming->total,
                'absences' => $absent,
                'in_time' => $absent - $late,
                'late' => $late,
                'leaders' => $partnered ? $counts->coming->leader : null,
                'followers' => $partnered ? $counts->coming->follower : null,
                'both' => $partnered ? $counts->coming->both : null,
                'spots_offered' => $offered,
                'spots_taken' => $taken,
                'visitors' => $counts->visitors,
                'missing' => $counts->missing,
            ];
            $totals['sessions']++;
            $totals['expected'] += $counts->enrolled->total;
            $totals['absences'] += $absent;
            $totals['late'] += $late;
            $totals['in_time'] += $absent - $late;
            $totals['spots_offered'] += $offered;
            $totals['spots_taken'] += $taken;
            $totals['unbalanced'] += $counts->missing ? 1 : 0;

            $this->roster->tallyStudents($students, $r);
            foreach ($r->claims as $claim) {
                $coverers[$claim->user_id] ??= ['taken' => 0, 'leader' => 0, 'follower' => 0];
                $coverers[$claim->user_id]['taken']++;
                $coverers[$claim->user_id][$claim->role === DanceRole::Leader ? 'leader' : 'follower']++;
            }
        }

        $attendance = $totals['expected'] ? round(($totals['expected'] - $totals['absences']) / $totals['expected'], 4) : null;

        return [
            'planned' => $all->where('status', SessionStatus::Scheduled)->count(),
            'cancelled' => $all->where('status', SessionStatus::Cancelled)->count(),
            'totals' => $totals + ['attendance' => $attendance],
            'sessions' => $rows,
            'students' => $students,
            'coverers' => $coverers,
        ];
    }
}
