<?php

namespace App\Support\Achievements;

use App\Enums\Role;
use App\Models\Achievement;
use App\Models\SchoolBadgeAward;
use App\Models\Setting;
use App\Models\SpotAlert;
use App\Models\User;
use App\Support\Progress\Runs;
use App\Support\Progress\StudentHistory;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * Students' badges. What a student has earned is worked out from their
 * history whenever they or a manager look, and kept: a badge once earned is
 * never taken away, whatever changes later. Looking is enough, so the school
 * needs no scheduled task for this; one that runs keeps the managers'
 * figures fresh for students who have not opened the app.
 */
class Achievements
{
    /** Students checked again by the scheduled task when not looked at for this long. */
    public const STALE_HOURS = 24;

    /**
     * Students checked when a manager opens the badges, on hosting without
     * the scheduled task. Each check reads a student's whole history, so a
     * few per visit keeps the page quick.
     */
    public const REFRESH_ON_VISIT = 5;

    public function __construct(private readonly SchoolClock $clock) {}

    /** Whether the school has achievements on. */
    public static function enabled(): bool
    {
        return (bool) (Setting::loaded()->achievements_enabled ?? false);
    }

    /**
     * Works out what the student has earned by now and keeps what is new.
     * Returns what the badges are counted from, to show their progress.
     */
    public function check(User $student): ?BadgeCount
    {
        $badges = Catalogue::on(Setting::loaded());
        if ($badges === []) {
            return null;
        }
        $history = StudentHistory::of($student);
        $now = CarbonImmutable::now();
        $runs = Runs::of($history->entries, $this->clock->today());
        $earned = BadgeRules::of($history, $runs) + PeriodRules::of($history, $this->clock->today());
        $earned['all_set'] = $this->allSet($student) ? [1 => $now] : [];

        $have = $student->achievements()->get(['badge', 'step'])->map(fn (Achievement $a) => $a->badge.':'.$a->step)->flip();
        $rows = [];
        foreach ($badges as $badge) {
            foreach ($earned[$badge->key] as $step => $at) {
                $counts = match ($badge->kind) {
                    Badge::STEPS => in_array($step, $badge->steps, true),
                    Badge::ONCE => $step === 1,
                    default => true,
                };
                if ($counts && ! $have->has($badge->key.':'.$step)) {
                    $rows[] = ['user_id' => $student->id, 'badge' => $badge->key, 'step' => $step, 'earned_at' => $at, 'created_at' => $now, 'updated_at' => $now];
                }
            }
        }
        // Two pages asking at once must not earn a badge twice.
        Achievement::query()->insertOrIgnore($rows);
        $student->forceFill(['achievements_checked_at' => $now, 'weeks_in_a_row' => $runs->current])->saveQuietly();

        return new BadgeCount($history, $runs, $earned, $this->clock->today());
    }

    /** The calendar link is in use and at least one open-spot alert is on. */
    private function allSet(User $student): bool
    {
        return $student->calendar_token !== null && SpotAlert::query()->where('user_id', $student->id)->exists();
    }

    /**
     * A student's badges: for themselves, or for a manager looking at them
     * (who sees them even when the student chose not to).
     *
     * @return array<string, mixed>
     */
    public function present(User $student, bool $forManager = false): array
    {
        $settings = Setting::loaded();
        $badges = Catalogue::on($settings);
        if ($badges === []) {
            return ['enabled' => false];
        }
        if ($student->hide_achievements && ! $forManager) {
            return ['enabled' => true, 'hidden' => true];
        }
        $count = $this->check($student);
        $mine = $student->achievements()->orderBy('step')->get()->toBase()->groupBy('badge');
        $awards = $student->schoolBadgeAwards()->with('badge')->orderByDesc('awarded_at')->orderByDesc('id')->get();
        $tz = $this->clock->timezone();
        $day = fn (CarbonImmutable $at) => $at->setTimezone($tz)->toDateString();

        $shown = collect($badges)
            ->filter(fn (Badge $b) => ! $b->surprise || $mine->has($b->key))
            ->map(fn (Badge $b) => [
                'key' => $b->key,
                'family' => $b->family,
                'kind' => $b->kind,
                'steps' => $b->steps,
                'surprise' => $b->surprise,
                'earned' => ($mine->get($b->key) ?? collect())->map(fn (Achievement $a) => ['step' => $a->step, 'earned_on' => $day($a->earned_at)])->values()->all(),
                'progress' => $count?->progress($b, ...($mine->get($b->key) ?? collect())->pluck('step')->all()),
            ])->values()->all();
        $earnedKeys = $mine->keys()->intersect(collect($badges)->pluck('key'));

        return [
            'enabled' => true,
            'hidden' => (bool) $student->hide_achievements,
            /** @var list<'showing_up'|'steady'|'team_player'|'exploring'|'growing'|'loyalty'> */
            'families' => collect($badges)->pluck('family')->unique()->values()->all(),
            /** @var array{current: int, longest: int, paused: bool} */
            'run' => $count?->runs->toArray(),
            /** @var string|null */
            'since' => $count?->history->danced()->first()?->date,
            'total' => collect($shown)->sum(fn (array $b) => count($b['earned'])) + $awards->count(),
            /** @var list<array{key: string, family: 'showing_up'|'steady'|'team_player'|'exploring'|'growing'|'loyalty', kind: 'steps'|'repeat'|'once', steps: list<int>, surprise: bool, earned: list<array{step: int, earned_on: string}>, progress: array{value: int, target: int}|null}> */
            'badges' => $shown,
            'secrets' => collect($badges)->filter(fn (Badge $b) => $b->surprise && ! $mine->has($b->key))->count(),
            /** @var list<array{id: int, badge_id: int, name: string, description: string|null, icon: string, tone: 'peach'|'pink'|'mint'|'sky'|'brand'|'stage'|'muted', note: string|null, awarded_on: string}> */
            'school' => $awards->map(fn (SchoolBadgeAward $a) => [
                'id' => $a->id,
                'badge_id' => $a->school_badge_id,
                'name' => $a->badge->name,
                'description' => $a->badge->description,
                'icon' => $a->badge->icon,
                'tone' => $a->badge->tone,
                'note' => $a->note,
                'awarded_on' => $day($a->awarded_at),
            ])->values()->all(),
            /** @var list<array{ref: string, step: int}> */
            'unseen' => $forManager ? [] : $this->unseen($mine->only($earnedKeys->all())->flatten(1), $awards),
            'pinned' => $this->pinned($student, $earnedKeys, $awards),
        ];
    }

    /**
     * What they earned since they last looked, oldest first.
     *
     * @param  Collection<int, Achievement>  $mine
     * @param  Collection<int, SchoolBadgeAward>  $awards
     * @return list<array{ref: string, step: int}>
     */
    private function unseen(Collection $mine, Collection $awards): array
    {
        return $mine->filter(fn (Achievement $a) => $a->seen_at === null)->sortBy('earned_at')
            ->map(fn (Achievement $a) => ['ref' => $a->badge, 'step' => $a->step])
            ->concat($awards->filter(fn (SchoolBadgeAward $a) => $a->seen_at === null)->reverse()
                ->map(fn (SchoolBadgeAward $a) => ['ref' => 'school:'.$a->id, 'step' => 0]))
            ->values()->all();
    }

    /** @return list<string> the badges they show first now, without working out the rest */
    public function pinnedBy(User $student): array
    {
        $keys = $student->achievements()->distinct()->pluck('badge')->toBase()->intersect(array_column(Catalogue::on(Setting::loaded()), 'key'));

        return $this->pinned($student, $keys, $student->schoolBadgeAwards()->get()->toBase());
    }

    /**
     * The badges they chose to show first, leaving out any they no longer have in view.
     *
     * @param  Collection<int, string>  $earnedKeys
     * @param  Collection<int, SchoolBadgeAward>  $awards
     * @return list<string>
     */
    private function pinned(User $student, Collection $earnedKeys, Collection $awards): array
    {
        $mine = $earnedKeys->concat($awards->map(fn (SchoolBadgeAward $a) => 'school:'.$a->id));

        return collect($student->pinned_badges ?? [])->filter(fn (string $ref) => $mine->contains($ref))->values()->all();
    }

    /** Since when a badge counts as earned lately, in the managers' figures. */
    public const RECENT_DAYS = 30;

    /** Weeks in a row from which a student counts as on a run, in the managers' figures. */
    public const RUN_WEEKS = 4;

    /**
     * Two figures for managers: how many active students earned a badge
     * lately, and how many are on a run of weeks. Students nobody has looked
     * at for a day are checked first, a few on each visit.
     *
     * @return array{enabled: bool, students: int, earned_lately: int, on_a_run: int}
     */
    public function figures(): array
    {
        if (! self::enabled()) {
            return ['enabled' => false, 'students' => 0, 'earned_lately' => 0, 'on_a_run' => 0];
        }
        $this->refreshStale(self::REFRESH_ON_VISIT);
        $students = User::query()->where('role', Role::Student->value)->where('active', true);

        return [
            'enabled' => true,
            'students' => (clone $students)->count(),
            'earned_lately' => (clone $students)->whereHas('achievements', fn ($q) => $q->where('earned_at', '>=', CarbonImmutable::now()->subDays(self::RECENT_DAYS)))->count(),
            'on_a_run' => (clone $students)->where('weeks_in_a_row', '>=', self::RUN_WEEKS)->count(),
        ];
    }

    /** The student has been shown everything they earned so far. */
    public function markSeen(User $student): void
    {
        $now = CarbonImmutable::now();
        $student->achievements()->whereNull('seen_at')->update(['seen_at' => $now]);
        $student->schoolBadgeAwards()->whereNull('seen_at')->update(['seen_at' => $now]);
    }

    /** The same once an hour, whatever minute the hosting starts the scheduled task at. */
    public function refreshIfDue(): void
    {
        if (Cache::add('achievements:refreshed:'.CarbonImmutable::now()->format('Y-m-d H'), true, 7200)) {
            $this->refreshStale();
        }
    }

    /**
     * Checks the students nobody has looked at for a day, a few at a time.
     * Returns how many were checked.
     */
    public function refreshStale(int $limit = 100): int
    {
        if (! self::enabled()) {
            return 0;
        }
        $students = User::query()->where('role', Role::Student->value)->where('active', true)
            ->where(fn ($q) => $q->whereNull('achievements_checked_at')
                ->orWhere('achievements_checked_at', '<', CarbonImmutable::now()->subHours(self::STALE_HOURS)))
            ->orderBy('achievements_checked_at')->limit($limit)->get();
        $students->each(fn (User $s) => $this->check($s));

        return $students->count();
    }
}
