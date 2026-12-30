<?php

namespace App\Support\Progress;

use App\Models\Holiday;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * A student's progress page: how much they danced in a period (this term,
 * this year or ever), the last twelve weeks day by day and week by week,
 * their mix of styles and roles and their personal bests, and for a term
 * their own goal. All of it is counted from StudentHistory. Their levels
 * are StudentLevels' business.
 */
class StudentProgress
{
    /** Weeks shown in the activity calendar and the weekly bars. */
    public const WEEKS = 12;

    public const PERIODS = ['term', 'year', 'all'];

    /** A term needs this many classes of theirs to be anyone's "best term". */
    private const BEST_TERM_MIN = 4;

    public function __construct(private readonly SchoolClock $clock, private readonly TermGoal $goals) {}

    /** @return array<string, mixed> */
    public function for(User $student, string $period): array
    {
        $history = StudentHistory::of($student);
        $today = $this->clock->today();
        $term = $this->clock->currentTerm();
        $entries = match ($period) {
            'term' => $term ? $this->inTerm($history->entries, $term) : collect(),
            'year' => $history->entries->filter(fn (HistoryEntry $e) => $e->date >= $today->startOfYear()->toDateString())->values(),
            default => $history->entries,
        };
        $summary = $this->summary($entries);

        return [
            'period' => $period,
            'term' => $term ? ['id' => $term->id, 'name' => $term->name] : null,
            'summary' => $summary,
            // Their own goal for the term, with the number of their classes in it as a hint.
            'goal' => $period === 'term' && $term ? $this->goals->for($student, $term, $summary['danced']) : null,
            'previous' => $period === 'term' && $term ? $this->previous($history, $term) : null,
            'disciplines' => $this->disciplines($entries),
            'roles' => $this->roles($entries),
            'activity' => $this->activity($history->entries, $today),
            'weeks' => $this->weeks($history->entries, $today),
            // Every style in their history, so each keeps one colour on the page.
            'styles' => $this->disciplines($history->entries, danced: false)->map(fn (array $d) => ['id' => $d['id'], 'name' => $d['name'], 'colour' => $d['colour']])->sortBy('id')->values(),
            'bests' => $this->bests($history),
        ];
    }

    /**
     * What happened in a set of entries. "held" and "attendance" are about the
     * student's own classes, exactly as the manager sees them; "danced" adds
     * the covered spots and the recoveries.
     *
     * @param  Collection<int, HistoryEntry>  $entries
     * @return array{held: int, own_danced: int, attendance: float|null, danced: int, minutes: int, spots: int, recoveries: int, notices: int, late: int}
     */
    public function summary(Collection $entries): array
    {
        $own = Attended::of($entries->filter(fn (HistoryEntry $e) => $e->isClass()));
        $danced = $entries->filter(fn (HistoryEntry $e) => $e->danced());

        return [
            'held' => $own->held,
            'own_danced' => $own->danced,
            'attendance' => $own->rate(),
            'danced' => $danced->count(),
            'minutes' => $danced->sum(fn (HistoryEntry $e) => $e->minutes()),
            'spots' => $danced->filter(fn (HistoryEntry $e) => $e->isSpot())->count(),
            'recoveries' => $danced->filter(fn (HistoryEntry $e) => $e->kind === HistoryEntry::KIND_RECOVERY)->count(),
            'notices' => $own->notices,
            'late' => $own->late,
        ];
    }

    /**
     * @param  Collection<int, HistoryEntry>  $entries
     * @return Collection<int, HistoryEntry>
     */
    public function inTerm(Collection $entries, Term $term): Collection
    {
        [$from, $to] = [$term->starts_on->toDateString(), $term->ends_on->toDateString()];

        return $entries->filter(fn (HistoryEntry $e) => $e->session
            ? $e->session->term_id === $term->id
            : $e->date >= $from && $e->date <= $to)->values();
    }

    /**
     * The term before this one in which they had classes, to compare with.
     *
     * @return array<string, mixed>|null
     */
    private function previous(StudentHistory $history, Term $term): ?array
    {
        $before = $history->enrolments->pluck('term')->unique('id')
            ->filter(fn (Term $t) => $t->starts_on->lessThan($term->starts_on))
            ->sortBy(fn (Term $t) => $t->starts_on->toDateString())->last();

        return $before ? ['name' => $before->name] + $this->summary($this->inTerm($history->entries, $before)) : null;
    }

    /**
     * Classes and time per dance style, the most danced first. Recoveries
     * have no class, so no style.
     *
     * @param  Collection<int, HistoryEntry>  $entries
     * @return Collection<int, array{id: int, name: string, colour: ?string, danced: int, minutes: int}>
     */
    private function disciplines(Collection $entries, bool $danced = true): Collection
    {
        return $entries->filter(fn (HistoryEntry $e) => $e->session && (! $danced || $e->danced()))
            ->groupBy(fn (HistoryEntry $e) => $e->danceClass()->discipline_id)
            ->map(fn (Collection $items, int $id) => [
                'id' => $id,
                'name' => $items->first()->danceClass()->discipline->name,
                'colour' => $items->first()->danceClass()->discipline->colour,
                'danced' => $items->count(),
                'minutes' => $items->sum(fn (HistoryEntry $e) => $e->minutes()),
            ])
            ->sortBy([['danced', 'desc'], ['name', 'asc']])->values();
    }

    /**
     * Classes danced in each role, where classes have roles.
     *
     * @param  Collection<int, HistoryEntry>  $entries
     * @return array<string, int>
     */
    private function roles(Collection $entries): array
    {
        $counts = $entries->filter(fn (HistoryEntry $e) => $e->danced())->map(fn (HistoryEntry $e) => $e->role())->filter()->countBy();

        return ['leader' => $counts->get('leader', 0), 'follower' => $counts->get('follower', 0), 'both' => $counts->get('both', 0)];
    }

    private function firstWeek(CarbonImmutable $today): CarbonImmutable
    {
        return $today->startOfWeek(CarbonImmutable::MONDAY)->subWeeks(self::WEEKS - 1);
    }

    /**
     * The last twelve weeks day by day, with the holidays in them.
     *
     * @param  Collection<int, HistoryEntry>  $entries
     * @return array<string, mixed>
     */
    private function activity(Collection $entries, CarbonImmutable $today): array
    {
        $from = $this->firstWeek($today)->toDateString();

        return [
            'from' => $from,
            'to' => $today->toDateString(),
            'days' => $entries->filter(fn (HistoryEntry $e) => $e->date >= $from)->map(fn (HistoryEntry $e) => [
                'date' => $e->date,
                'kind' => $e->kind,
                'outcome' => $e->outcome,
                'discipline' => $e->session ? [
                    'id' => $e->danceClass()->discipline_id,
                    'name' => $e->danceClass()->discipline->name,
                    'colour' => $e->danceClass()->discipline->colour,
                ] : null,
                'level' => $e->danceClass()?->level->name,
                'start' => $e->session ? $this->clock->hour($e->session->starts_at) : null,
            ])->values(),
            'holidays' => Holiday::query()->where('ends_on', '>=', $from)->where('starts_on', '<=', $today->toDateString())
                ->orderBy('starts_on')->get()
                ->map(fn (Holiday $h) => ['name' => $h->name, 'starts_on' => $h->starts_on->toDateString(), 'ends_on' => $h->ends_on->toDateString()]),
        ];
    }

    /**
     * Classes danced in each of the last twelve weeks, split by dance style
     * (id 0 for recoveries, which have none).
     *
     * @param  Collection<int, HistoryEntry>  $entries
     * @return list<array<string, mixed>>
     */
    private function weeks(Collection $entries, CarbonImmutable $today): array
    {
        $byWeek = $entries->filter(fn (HistoryEntry $e) => $e->danced())->groupBy(fn (HistoryEntry $e) => $e->week());
        $rows = [];
        for ($i = 0, $week = $this->firstWeek($today); $i < self::WEEKS; $i++, $week = $week->addWeek()) {
            $items = $byWeek->get($week->toDateString(), collect());
            $rows[] = [
                'week' => $week->toDateString(),
                'danced' => $items->count(),
                'minutes' => $items->sum(fn (HistoryEntry $e) => $e->minutes()),
                'parts' => $items->countBy(fn (HistoryEntry $e) => $e->danceClass()->discipline_id ?? 0)
                    ->map(fn (int $n, int $id) => ['id' => $id, 'danced' => $n])->sortBy('id')->values(),
            ];
        }

        return $rows;
    }

    /**
     * Their personal bests: busiest week, best term, first day and totals.
     *
     * @return array<string, mixed>
     */
    private function bests(StudentHistory $history): array
    {
        $danced = $history->danced();
        $week = $danced->countBy(fn (HistoryEntry $e) => $e->week())->sortKeys()->sortDesc();
        $term = $history->classes()->groupBy(fn (HistoryEntry $e) => $e->session->term_id)
            ->filter(fn (Collection $items) => $items->count() >= self::BEST_TERM_MIN)
            ->map(fn (Collection $items) => [
                'name' => $items->first()->enrolment->term->name,
                'held' => $items->count(),
                'attendance' => Attended::of($items)->rate(),
                'starts' => $items->first()->enrolment->term->starts_on->toDateString(),
            ])
            // The best attendance; between equals, the latest term.
            ->sortBy([['attendance', 'desc'], ['starts', 'desc']])->first();

        return [
            'since' => $danced->first()?->date,
            'danced' => $danced->count(),
            'minutes' => $danced->sum(fn (HistoryEntry $e) => $e->minutes()),
            'busiest_week' => $week->isEmpty() ? null : ['week' => $week->keys()->first(), 'danced' => $week->first()],
            'best_term' => $term ? collect($term)->except('starts')->all() : null,
        ];
    }
}
