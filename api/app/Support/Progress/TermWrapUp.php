<?php

namespace App\Support\Progress;

use App\Models\Achievement;
use App\Models\SchoolBadgeAward;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Achievements\Catalogue;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;

/**
 * A student's term on one card, to keep or share as an image: classes and
 * hours danced, their top style, their longest run of weeks, the badges they
 * earned and their goal. Home offers it in the last two weeks of a term and
 * the month after it.
 */
class TermWrapUp
{
    /** Days before a term ends from which Home offers its card. */
    public const BEFORE_END = 14;

    /** Days after a term ended that Home still offers its card. */
    public const AFTER_END = 30;

    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly StudentProgress $progress,
        private readonly TermGoal $goals,
    ) {}

    /**
     * The term Home offers a card for, if any: the current one near its end,
     * or the last one that ended, for a month. Only terms they had classes in.
     */
    public function offered(User $student): ?Term
    {
        $today = $this->scheduler->today()->toDateString();
        $mine = Term::query()->whereHas('enrolments', fn ($q) => $q->where('user_id', $student->id));

        return (clone $mine)->where('starts_on', '<=', $today)->where('ends_on', '>=', $today)
            ->where('ends_on', '<=', $this->scheduler->today()->addDays(self::BEFORE_END)->toDateString())->first()
            ?? (clone $mine)->where('ends_on', '<', $today)
                ->where('ends_on', '>=', $this->scheduler->today()->subDays(self::AFTER_END)->toDateString())
                ->orderByDesc('ends_on')->first();
    }

    /** @return array<string, mixed> */
    public function for(User $student, Term $term): array
    {
        $history = StudentHistory::of($student);
        $entries = $this->progress->inTerm($history->entries, $term);
        $summary = $this->progress->summary($entries);
        $styles = $entries->filter(fn (HistoryEntry $e) => $e->danced() && $e->session)
            ->countBy(fn (HistoryEntry $e) => $e->danceClass()->discipline->name)
            ->sortDesc();
        $goal = $this->goals->for($student, $term, $summary['danced']);

        return [
            'term' => [
                'id' => $term->id,
                'name' => $term->name,
                'starts_on' => $term->starts_on->toDateString(),
                'ends_on' => $term->ends_on->toDateString(),
                'finished' => $term->ends_on->toDateString() < $this->scheduler->today()->toDateString(),
            ],
            'school' => Setting::schoolName(),
            'name' => $student->name,
            'summary' => $summary,
            'top_style' => $styles->isEmpty() ? null : ['name' => $styles->keys()->first(), 'danced' => $styles->first()],
            'styles' => $styles->count(),
            'longest_run' => Runs::of($entries, $this->scheduler->today())->longest,
            'badges' => $this->badges($student, $term),
            'goal' => $goal['classes'] === null ? null : ['classes' => $goal['classes'], 'reached' => $goal['reached']],
        ];
    }

    /**
     * The badges they earned during the term, when the school has
     * achievements on and they did not hide them: catalogue badges by key,
     * the school's own by name.
     *
     * @return list<array{key: ?string, step: int, name: ?string}>
     */
    private function badges(User $student, Term $term): array
    {
        if (Catalogue::on(Setting::loaded()) === [] || $student->hide_achievements) {
            return [];
        }
        $tz = $this->scheduler->timezone();
        $from = CarbonImmutable::parse($term->starts_on->toDateString(), $tz)->utc();
        $to = CarbonImmutable::parse($term->ends_on->toDateString(), $tz)->endOfDay()->utc();
        $keys = collect(Catalogue::on(Setting::loaded()))->pluck('key');

        return Achievement::query()->where('user_id', $student->id)->whereBetween('earned_at', [$from, $to])
            ->whereIn('badge', $keys)->orderBy('earned_at')->get()
            ->map(fn (Achievement $a) => ['key' => $a->badge, 'step' => $a->step, 'name' => null])
            ->concat(SchoolBadgeAward::query()->with('badge')->where('user_id', $student->id)->whereBetween('awarded_at', [$from, $to])
                ->orderBy('awarded_at')->get()
                ->map(fn (SchoolBadgeAward $a) => ['key' => null, 'step' => 0, 'name' => $a->badge->name]))
            ->values()->all();
    }
}
