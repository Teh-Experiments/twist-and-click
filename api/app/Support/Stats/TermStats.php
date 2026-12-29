<?php

namespace App\Support\Stats;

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
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Term statistics. Attendance comes from absence notices: everyone enrolled
 * is counted as present unless they reported an absence. Only sessions that
 * have already started count.
 *
 * What is kept in the cache, with ids where names are read fresh:
 *
 * @phpstan-type Counted array{
 *     term: array{id: int, name: string},
 *     sessions_held: int,
 *     totals: array{expected: int, absences: int, in_time: int, late: int, attendance: float|null},
 *     spots: array{offered: int, taken: int},
 *     classes: list<array{class_id: int, enrolled: int, sessions: int, expected: int, absences: int, in_time: int, late: int, attendance: float|null, claimed: int, balance: array{avg_leaders: float, avg_followers: float, unbalanced_sessions: int}|null, spots_offered: int}>,
 *     students: list<array{user_id: int, sessions: int, absences: int, in_time: int, late: int, spots_taken: int, attendance: float|null}>,
 *     weeks: list<array{week: string, sessions: int, expected: int, absences: int, attendance: float|null, spots: int}>,
 *     enrolments: Trend
 * }
 * @phpstan-type Trend array{terms: list<array{id: int, name: string}>, rows: list<array{class_id: int, counts: array<int, int>, roles: array{leader: int, follower: int, both: int}|null}>}
 */
class TermStats
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly SessionRoster $roster,
        private readonly OpenSpots $spots,
        private readonly AttendanceCache $cache,
    ) {}

    /**
     * The term's figures. The counts are kept until something they count
     * from changes; class names and student names are read fresh.
     *
     * @return array{
     *     term: array{id: int, name: string},
     *     sessions_held: int,
     *     totals: array{expected: int, absences: int, in_time: int, late: int, attendance: float|null},
     *     spots: array{offered: int, taken: int},
     *     classes: list<array{class: ClassSummary, enrolled: int, sessions: int, expected: int, absences: int, in_time: int, late: int, attendance: float|null, claimed: int, balance: array{avg_leaders: float, avg_followers: float, unbalanced_sessions: int}|null, spots_offered: int}>,
     *     students: list<array{user_id: int, name: string, deleted: bool, sessions: int, absences: int, in_time: int, late: int, spots_taken: int, attendance: float|null}>,
     *     weeks: list<array{week: string, sessions: int, expected: int, absences: int, attendance: float|null, spots: int}>,
     *     enrolments: array{terms: list<array{id: int, name: string}>, rows: list<array{class: ClassSummary, counts: array<int, int>, roles: array{leader: int, follower: int, both: int}|null}>},
     * }
     */
    public function of(Term $term): array
    {
        $stats = $this->cache->remember('term-stats:'.$term->id, fn () => $this->count($term));

        $ids = array_unique([...array_column($stats['classes'], 'class_id'), ...array_column($stats['enrolments']['rows'], 'class_id')]);
        $classes = DanceClass::query()->with(['discipline', 'level', 'room', 'teachers'])->whereIn('id', $ids)->get()->keyBy('id');

        // Most absences first (the page shows ten until "Show all").
        $people = User::query()->whereIn('id', array_column($stats['students'], 'user_id'))->get(['id', 'name', 'erased_at'])->keyBy('id');
        $students = array_map(fn (array $r) => [
            'user_id' => $r['user_id'],
            'name' => $people->get($r['user_id'])->name ?? '?',
            // Their data was deleted: they have no page to go to.
            'deleted' => $people->get($r['user_id'])?->erased_at !== null,
        ] + $r, $stats['students']);
        usort($students, fn (array $a, array $b) => [$b['absences'], $b['late'], $a['name']] <=> [$a['absences'], $a['late'], $b['name']]);

        // The class itself in place of its id.
        $rows = [];
        foreach ($stats['classes'] as $row) {
            $class = ClassSummary::in($classes[$row['class_id']], $term);
            unset($row['class_id']);
            $rows[] = ['class' => $class] + $row;
        }
        $trend = [];
        foreach ($stats['enrolments']['rows'] as $row) {
            $trend[] = ['class' => ClassSummary::in($classes[$row['class_id']], $term), 'counts' => $row['counts'], 'roles' => $row['roles']];
        }

        return [
            'classes' => $rows,
            'students' => $students,
            'enrolments' => ['terms' => $stats['enrolments']['terms'], 'rows' => $trend],
        ] + $stats;
    }

    /** @return Counted */
    private function count(Term $term): array
    {
        $spotsFrom = $this->spots->from();
        $sessions = ClassSession::query()
            ->with(['danceClass.discipline'])
            ->where('term_id', $term->id)
            ->where('status', SessionStatus::Scheduled->value)
            ->where('starts_at', '<=', CarbonImmutable::now())
            ->orderBy('starts_at')
            ->get();
        $rosters = $this->roster->load($sessions);

        // What each date adds up to; the classes, the weeks and the term are sums of these.
        $dates = [];
        $byStudent = [];
        // Open spots each student took; one of a class they were in that day already counts as theirs (SessionRoster).
        $taken = [];
        foreach ($sessions as $s) {
            $counts = $rosters[$s->id]->counts();
            $dates[] = [
                'class_id' => $s->dance_class_id,
                'partnered' => $s->danceClass->discipline->partnered,
                'week' => $s->date->startOfWeek(CarbonImmutable::MONDAY)->toDateString(),
                'expected' => $counts->enrolled->total,
                'absences' => $counts->absent->total,
                'late' => $counts->late,
                'claimed' => $counts->claimed->total,
                'offered' => $rosters[$s->id]->spotsOffered($counts, $spotsFrom),
                'leaders' => $counts->coming->leader,
                'followers' => $counts->coming->follower,
                'unbalanced' => $counts->missing ? 1 : 0,
            ];
            $this->roster->tallyStudents($byStudent, $rosters[$s->id]);
            foreach ($rosters[$s->id]->claims as $claim) {
                $taken[$claim->user_id] = ($taken[$claim->user_id] ?? 0) + 1;
            }
        }

        $classModels = DanceClass::query()->get()->keyBy('id');
        $day = $this->scheduler->referenceDay($term);
        $enrolledNow = Enrolment::query()->where('term_id', $term->id)->covering($day)->selectRaw('dance_class_id, count(*) as n')
            ->groupBy('dance_class_id')->pluck('n', 'dance_class_id');

        $classRows = collect($dates)->groupBy('class_id')->map(fn (Collection $held, int $id) => [
            'class_id' => $id,
            'enrolled' => (int) ($enrolledNow[$id] ?? 0),
            'sessions' => $held->count(),
            ...$this->attendance($held),
            'claimed' => (int) $held->sum('claimed'),
            'balance' => $this->balance($held->where('partnered', true)),
            'spots_offered' => (int) $held->sum('offered'),
        ])->sortBy(fn (array $r) => [$r['attendance'] ?? 2, $classModels[$r['class_id']]->weekday, $classModels[$r['class_id']]->starts_at])
            ->values()->all();

        // Every student expected at a class held or who took an open spot, with the spots they took.
        foreach (array_keys($taken) as $id) {
            $byStudent[$id] ??= ['sessions' => 0, 'absences' => 0, 'in_time' => 0, 'late' => 0];
        }
        $students = collect($byStudent)->map(fn ($r, $id) => ['user_id' => $id] + $r + [
            'spots_taken' => $taken[$id] ?? 0,
            'attendance' => $r['sessions'] ? round(($r['sessions'] - $r['absences']) / $r['sessions'], 4) : null,
        ])->values()->all();

        return [
            'term' => ['id' => $term->id, 'name' => $term->name],
            'sessions_held' => $sessions->count(),
            'totals' => $this->attendance(collect($dates)),
            'spots' => [
                'offered' => (int) collect($dates)->sum('offered'),
                'taken' => (int) collect($dates)->where('partnered', true)->sum('claimed'),
            ],
            'classes' => $classRows,
            'students' => $students,
            // Attendance and open spots taken week by week (weeks start on Monday), for the trend chart.
            'weeks' => collect($dates)->groupBy('week')->sortKeys()->map(fn (Collection $held, string $week) => [
                'week' => $week,
                'sessions' => $held->count(),
                'expected' => (int) $held->sum('expected'),
                'absences' => (int) $held->sum('absences'),
                'attendance' => $this->attendance($held)['attendance'],
                'spots' => (int) $held->sum('claimed'),
            ])->values()->all(),
            'enrolments' => $this->enrolmentTrend($term),
        ];
    }

    /**
     * The roles on the dates danced in couples; null when none was.
     *
     * @template T of array{leaders: int, followers: int, unbalanced: int, ...}
     *
     * @param  Collection<int, T>  $dates
     * @return array{avg_leaders: float, avg_followers: float, unbalanced_sessions: int}|null
     */
    private function balance(Collection $dates): ?array
    {
        return $dates->isEmpty() ? null : [
            'avg_leaders' => round($dates->sum('leaders') / $dates->count(), 1),
            'avg_followers' => round($dates->sum('followers') / $dates->count(), 1),
            'unbalanced_sessions' => (int) $dates->sum('unbalanced'),
        ];
    }

    /**
     * @template T of array{expected: int, absences: int, late: int, ...}
     *
     * @param  Collection<int, T>  $dates
     * @return array{expected: int, absences: int, in_time: int, late: int, attendance: float|null}
     */
    private function attendance(Collection $dates): array
    {
        [$expected, $absences, $late] = [(int) $dates->sum('expected'), (int) $dates->sum('absences'), (int) $dates->sum('late')];

        return [
            'expected' => $expected,
            'absences' => $absences,
            'in_time' => $absences - $late,
            'late' => $late,
            'attendance' => $expected ? round(($expected - $absences) / $expected, 4) : null,
        ];
    }

    /**
     * Students enrolled per class in this term and up to three terms before it,
     * and, for partner classes, how many of this term's dance each role (by
     * their latest enrolment in the term).
     *
     * @return Trend
     */
    private function enrolmentTrend(Term $term): array
    {
        $terms = Term::query()->where('starts_on', '<=', $term->starts_on)->orderByDesc('starts_on')->take(4)->get()->reverse()->values();
        $counts = Enrolment::query()->whereIn('term_id', $terms->pluck('id'))
            ->selectRaw('dance_class_id, term_id, count(distinct user_id) as n')
            ->groupBy('dance_class_id', 'term_id')
            ->toBase()
            ->get()
            ->mapWithKeys(fn ($row) => [$row->dance_class_id.'-'.$row->term_id => (int) $row->n]);

        $classes = DanceClass::query()->with(['discipline', 'level'])
            ->whereIn('id', $counts->keys()->map(fn (string $k) => (int) explode('-', $k)[0])->unique())
            ->get()
            ->sortBy(fn (DanceClass $c) => [$c->discipline->name, $c->level->position, $c->weekday, $c->starts_at]);

        $roles = Enrolment::query()->where('term_id', $term->id)->whereNotNull('role')
            ->orderBy('starts_on')->orderBy('id')
            ->get(['dance_class_id', 'user_id', 'role'])
            // The latest enrolment of each student in each class wins (a role change splits it).
            ->keyBy(fn (Enrolment $e) => $e->dance_class_id.'-'.$e->user_id)
            ->groupBy('dance_class_id')
            ->map(fn ($rows) => $rows->countBy(fn (Enrolment $e) => $e->role->value));

        return [
            'terms' => $terms->map(fn (Term $t) => ['id' => $t->id, 'name' => $t->name])->values()->all(),
            'rows' => $classes->map(fn (DanceClass $c) => [
                'class_id' => $c->id,
                'counts' => $terms->mapWithKeys(fn (Term $t) => [$t->id => $counts[$c->id.'-'.$t->id] ?? 0])->all(),
                'roles' => $c->discipline->partnered ? [
                    'leader' => (int) ($roles[$c->id]['leader'] ?? 0),
                    'follower' => (int) ($roles[$c->id]['follower'] ?? 0),
                    'both' => (int) ($roles[$c->id]['both'] ?? 0),
                ] : null,
            ])->values()->all(),
        ];
    }
}
