<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RecoveryUse;
use App\Models\Term;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * The example school's earlier terms, so students have a year behind them
 * to look at: progress, levels reached and badges. DemoSchool calls it while
 * building, once the terms exist.
 *
 * The school grew, so fewer of today's students were there the further
 * back; and two terms ago or more, they were one level lower where their
 * style has one.
 */
class DemoSchoolHistory
{
    /** How many terms before this one. */
    public const TERMS = 3;

    public const RECOVERY_NOTE = 'Recuperación de ejemplo';

    /**
     * The student who can log in is in one level of each style, the highest
     * of the ones the draw gave them, so their levels read as a path.
     */
    public function oneLevelPerStyle(User $star, Term $current): void
    {
        Enrolment::query()->where('user_id', $star->id)->where('term_id', $current->id)->with('danceClass.level')->get()
            ->groupBy(fn (Enrolment $e) => $e->danceClass->discipline_id)
            ->each(fn (Collection $mine) => $mine->sortByDesc(fn (Enrolment $e) => $e->danceClass->level->position)->skip(1)->each->delete());
    }

    /**
     * Who was in which class in the earlier terms, from who is in them
     * now. The student who can log in was there all along.
     *
     * @param  list<Term>  $terms  the earlier terms, the oldest first
     */
    public function enrol(Term $current, array $terms, ?User $star): void
    {
        $now = Enrolment::query()->where('term_id', $current->id)->with('danceClass.level')->orderBy('dance_class_id')->orderBy('id')->get();
        $classes = DanceClass::query()->with('level')->get();
        $row = DemoRows::of(DanceClass::class);
        $userRow = DemoRows::of(User::class);
        $below = fn (DanceClass $class): DanceClass => $classes->first(
            fn (DanceClass $c) => $c->discipline_id === $class->discipline_id && $c->level->position === $class->level->position - 1,
        ) ?? $class;

        foreach (array_reverse($terms) as $i => $term) {
            $back = $i + 1;
            foreach ($now as $enrolment) {
                $mine = $star && $enrolment->user_id === $star->id;
                if (! $mine && crc32($userRow[$enrolment->user_id].'+'.$row[$enrolment->dance_class_id]) % 100 >= 90 - 15 * $back) {
                    continue;
                }
                $class = $back >= 2 ? $below($enrolment->danceClass) : $enrolment->danceClass;
                $busyThatDay = Enrolment::query()->where('user_id', $enrolment->user_id)->where('term_id', $term->id)
                    ->whereHas('danceClass', fn ($q) => $q->where('weekday', $class->weekday))->exists();
                if ($busyThatDay) {
                    continue;
                }
                Enrolment::query()->create([
                    'user_id' => $enrolment->user_id,
                    'dance_class_id' => $class->id,
                    'term_id' => $term->id,
                    'role' => $enrolment->role,
                    'price_unit' => $enrolment->price_unit,
                ]);
            }
        }
    }

    /**
     * The student who can log in is also learning the other role of the
     * style they are best at, from its first level and only since this
     * term: "My levels" has two roles to tell apart.
     */
    public function otherRole(User $star, Term $current): void
    {
        $mine = Enrolment::query()->where('user_id', $star->id)->where('term_id', $current->id)->with('danceClass.level')->get();
        $best = $mine->filter(fn (Enrolment $e) => in_array($e->role, [DanceRole::Leader, DanceRole::Follower], true))
            ->sortByDesc(fn (Enrolment $e) => $e->danceClass->level->position)->first();
        $first = $best ? DanceClass::query()->where('discipline_id', $best->danceClass->discipline_id)->with('level')->get()
            ->sortBy(fn (DanceClass $c) => $c->level->position)->first() : null;
        if (! $best || ! $first || $first->level_id === $best->danceClass->level_id || $mine->contains(fn (Enrolment $e) => $e->danceClass->weekday === $first->weekday)) {
            return;
        }
        Enrolment::query()->create([
            'user_id' => $star->id,
            'dance_class_id' => $first->id,
            'term_id' => $current->id,
            'role' => $best->role === DanceRole::Leader ? DanceRole::Follower : DanceRole::Leader,
        ]);
    }

    /**
     * The student who can log in never missed a class without notice, so
     * their run of weeks is alive, and made up for the last class of the
     * earlier terms they gave notice of.
     *
     * @param  list<Term>  $terms
     */
    public function tidy(User $star, array $terms): void
    {
        $sessions = ClassSession::query()->whereIn('term_id', collect($terms)->pluck('id'));
        $absences = Absence::query()->where('user_id', $star->id)->whereIn('class_session_id', $sessions->select('id'));

        Absence::query()->where('user_id', $star->id)->where('late', true)
            ->whereIn('class_session_id', ClassSession::query()->where('starts_at', '<', CarbonImmutable::now())->select('id'))->delete();

        $last = $absences->with('session')->get()->sortByDesc(fn (Absence $a) => $a->session->date)->first();
        if ($last) {
            // Two days away, within the same month.
            $date = $last->session->date;
            RecoveryUse::query()->create([
                'user_id' => $star->id,
                'used_on' => ($date->day > 20 ? $date->subDays(2) : $date->addDays(2))->toDateString(),
                'note' => self::RECOVERY_NOTE,
            ]);
        }
    }
}
