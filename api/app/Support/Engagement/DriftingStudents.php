<?php

namespace App\Support\Engagement;

use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\RenewalAnswer;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\AttendanceCache;
use App\Support\Attendance\SessionRoster;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Students who may be about to quit, so the school can reach out in time.
 * Four signs, the strongest first:
 *
 * - missed_row: their last three classes or more were all missed, and they
 *   covered no open spot since.
 * - falling: they danced at most 60% of their classes in the last four
 *   weeks, 30 points or more below the four weeks before.
 * - not_renewed: the next term starts within 14 days, the school has
 *   already put at least a quarter of its students in it (so a school that
 *   enrols everyone on the first day is not flooded), and they are not in it.
 * - not_back: early in a term (its first 8 weeks), they were in the term
 *   before and are not in this one.
 *
 * Someone who joined less than two weeks ago is not asked about the next
 * term yet, nor anyone a manager marked in the guide to change terms. Students on a pause today, and those a manager reached out to in the last
 * 30 days, are left out.
 */
class DriftingStudents
{
    public const ROW = 3;

    public const WEEKS = 4;

    public const REACHED_OUT_DAYS = 30;

    /** Days before the next term starts when missing renewals count. */
    private const RENEW_DAYS = 14;

    /** Days in the school before someone counts as not renewing. */
    private const NEW_DAYS = 14;

    /** Share of this term's students already in the next one before anyone is flagged for not renewing. */
    private const RENEWED_SHARE = 0.25;

    private const ORDER = ['missed_row', 'falling', 'not_renewed', 'not_back'];

    public function __construct(
        private readonly SessionRoster $roster,
        private readonly SessionScheduler $scheduler,
        private readonly AttendanceCache $cache,
    ) {}

    /** @return array{data: list<array<string, mixed>>, reached_out: int} */
    public function list(): array
    {
        $today = $this->scheduler->today();
        $reasons = $this->cache->remember('drifting', fn () => $this->attendance($today));
        foreach ($this->terms($today) as $userId => $reason) {
            $reasons[$userId]['reasons'][] = $reason;
        }

        $paused = StudentPause::query()->on($today->toDateString())->pluck('user_id')->flip();
        $students = User::query()->whereIn('id', array_keys($reasons))
            ->where('role', Role::Student->value)->where('active', true)
            ->get()->reject(fn (User $u) => $paused->has($u->id));
        [$reached, $open] = $students->partition(fn (User $u) => $u->reached_out_at !== null && $u->reached_out_at->greaterThan(CarbonImmutable::now()->subDays(self::REACHED_OUT_DAYS)));

        $rows = $open->filter(fn (User $u) => ! empty($reasons[$u->id]['reasons']))->map(function (User $u) use ($reasons) {
            $found = collect($reasons[$u->id]['reasons'])->sortBy(fn (array $r) => array_search($r['kind'], self::ORDER, true))->values();

            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'phone' => $u->phone,
                'reasons' => $found->all(),
                'last_danced' => $reasons[$u->id]['last_danced'] ?? null,
                'rank' => array_search($found[0]['kind'], self::ORDER, true),
            ];
        })->sortBy([['rank', 'asc'], ['name', 'asc']])->map(fn (array $r) => array_diff_key($r, ['rank' => 0]))->values()->all();

        return ['data' => $rows, 'reached_out' => $reached->count()];
    }

    /**
     * Their own classes held in the last eight weeks, as danced or missed,
     * and the open spots they covered.
     *
     * @return array<int, array{reasons: list<array<string, mixed>>, last_danced?: ?string}>
     */
    private function attendance(CarbonImmutable $today): array
    {
        $since = $today->subWeeks(self::WEEKS * 2);
        $split = $today->subWeeks(self::WEEKS)->toDateString();
        $sessions = ClassSession::query()->where('status', SessionStatus::Scheduled->value)
            ->where('date', '>', $since->toDateString())->where('starts_at', '<=', CarbonImmutable::now())
            ->orderBy('starts_at')->get();

        /** @var array<int, list<array{date: string, danced: bool, spot: bool}>> $lines */
        $lines = [];
        foreach ($this->roster->load($sessions) as $r) {
            $date = $r->session->date->toDateString();
            foreach ($r->enrolments as $e) {
                $lines[$e->user_id][] = ['date' => $date, 'danced' => ! $r->isAbsent($e->user_id), 'spot' => false];
            }
            foreach ($r->claims as $c) {
                $lines[$c->user_id][] = ['date' => $date, 'danced' => true, 'spot' => true];
            }
        }

        $result = [];
        foreach ($lines as $userId => $items) {
            $danced = array_values(array_filter($items, fn ($i) => $i['danced']));
            $result[$userId] = ['reasons' => [], 'last_danced' => $danced ? end($danced)['date'] : null];
            $own = array_values(array_filter($items, fn ($i) => ! $i['spot']));

            // The last classes of theirs in a row that were missed, with no spot covered since.
            $row = 0;
            foreach (array_reverse($items) as $i) {
                if ($i['danced']) {
                    break;
                }
                $row++;
            }
            if ($row >= self::ROW) {
                $result[$userId]['reasons'][] = ['kind' => 'missed_row', 'count' => $row];

                continue;
            }

            $rate = function (array $part): ?float {
                return count($part) >= self::ROW ? count(array_filter($part, fn ($i) => $i['danced'])) / count($part) : null;
            };
            $before = $rate(array_filter($own, fn ($i) => $i['date'] <= $split));
            $now = $rate(array_filter($own, fn ($i) => $i['date'] > $split));
            if ($before !== null && $now !== null && $now <= 0.6 && $before - $now >= 0.3) {
                $result[$userId]['reasons'][] = ['kind' => 'falling', 'before' => round($before, 2), 'now' => round($now, 2)];
            }
        }

        return $result;
    }

    /**
     * Students not in the next term yet, or not back this term.
     *
     * @return Collection<int, array<string, mixed>>
     */
    private function terms(CarbonImmutable $today): Collection
    {
        $day = $today->toDateString();
        $found = collect();
        $current = Term::query()->where('starts_on', '<=', $day)->where('ends_on', '>=', $day)->orderBy('starts_on')->first();
        $base = $current ?? Term::query()->where('ends_on', '<', $day)->orderByDesc('ends_on')->first();
        if ($base === null) {
            return $found;
        }

        $next = Term::query()->where('starts_on', '>', $base->ends_on->toDateString())->orderBy('starts_on')->first();
        if ($next && $next->starts_on->diffInDays($today, true) <= self::RENEW_DAYS) {
            $staying = Enrolment::query()->where('term_id', $base->id)->toTermEnd()->pluck('user_id')->unique();
            // A place given from a waiting list too: whoever took one is not about to quit.
            $renewed = Enrolment::query()->where('term_id', $next->id)->pluck('user_id')->flip();
            $missing = $staying->reject(fn (int $id) => $renewed->has($id));
            // The school knows already whether they go on.
            $told = RenewalAnswer::query()->where('term_id', $base->id)->whereNotNull('going_on')->pluck('user_id')->flip();
            $new = $this->newcomers($base, $today);
            if ($staying->count() - $missing->count() >= $staying->count() * self::RENEWED_SHARE) {
                foreach ($missing->reject(fn (int $id) => $new->has($id) || $told->has($id)) as $id) {
                    $found[$id] = ['kind' => 'not_renewed', 'term' => $next->name];
                }
            }
        }

        if ($current && $current->starts_on->diffInDays($today, true) <= self::WEEKS * 2 * 7) {
            $previous = Term::query()->where('ends_on', '<', $current->starts_on->toDateString())->orderByDesc('ends_on')->first();
            if ($previous) {
                // In this term or one after it: they are back, or coming back.
                $here = Enrolment::query()->whereHas('term', fn ($q) => $q->where('starts_on', '>=', $current->starts_on->toDateString()))
                    ->pluck('user_id')->flip();
                $left = RenewalAnswer::query()->where('term_id', $previous->id)->where('going_on', false)->pluck('user_id')->flip();
                foreach (Enrolment::query()->where('term_id', $previous->id)->pluck('user_id')->unique() as $id) {
                    if (! $here->has($id) && ! $left->has($id)) {
                        $found[$id] ??= ['kind' => 'not_back', 'term' => $previous->name];
                    }
                }
            }
        }

        return $found;
    }

    /**
     * Students whose first class ever was, or will be, less than two weeks ago:
     * they joined during this term, not in an earlier one.
     *
     * @return Collection<int, int> keyed by student id
     */
    private function newcomers(Term $term, CarbonImmutable $today): Collection
    {
        $recent = $today->subDays(self::NEW_DAYS);
        $first = Enrolment::query()->with('term')->whereHas('term', fn ($q) => $q->where('starts_on', '<=', $term->starts_on->toDateString()))->get()
            ->groupBy('user_id')->map(fn ($own) => $own->map(fn (Enrolment $e) => $e->firstDay()->toDateString())->min());

        return $first->filter(fn (?string $day) => $day > $recent->toDateString())->keys()->flip();
    }
}
