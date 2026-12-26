<?php

namespace App\Support\Partners;

use App\Models\ClassCouple;
use App\Models\Enrolment;
use Carbon\CarbonImmutable;

/** The days a couple is linked for, when the enrolments of the two change (see Couples). */
class CoupleDates
{
    public function __construct(private readonly Couples $couples) {}

    /**
     * After a student's enrolments in a class changed: their links there keep
     * only the days both are in the class, and one left with none goes. With
     * the enrolment as it was before its dates were corrected, a link that
     * began or ended with it follows it, also to more days (not past the day
     * a manager unlinked them, nor to days when both have the same role).
     */
    public function trim(int $userId, int $classId, int $termId, ?Enrolment $before = null): void
    {
        foreach ($this->couples->ofStudent($userId, $classId, $termId) as $couple) {
            [$from, $to] = $before ? $this->room($couple, $before) : [$couple->firstDay(), $couple->lastDay()];
            foreach ([$couple->first_user_id, $couple->second_user_id] as $id) {
                [$first, $last] = $this->stay($id, $couple) ?? [$to->addDay(), $to];
                $from = $from->max($first);
                $to = $to->min($last);
            }
            if ($before) {
                [$from, $to] = $this->withRolesThatFit($couple, $from, $to);
            }
            if ($from->greaterThan($to)) {
                $couple->delete();
            } else {
                $couple->update([
                    'starts_on' => $from->equalTo($couple->term->starts_on) ? null : $from,
                    'ends_on' => $to->equalTo($couple->term->ends_on) ? null : $to,
                ]);
            }
        }
    }

    /**
     * The days a couple could have at most: where it began or ended with the
     * enrolment, on to the term's edge, or to another partner of either.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    private function room(ClassCouple $couple, Enrolment $before): array
    {
        [$from, $to] = [$couple->firstDay(), $couple->lastDay()];
        $others = collect([$couple->first_user_id, $couple->second_user_id])
            ->flatMap(fn (int $id) => $this->couples->ofStudent($id, $couple->dance_class_id, $couple->term_id))
            ->reject(fn (ClassCouple $c) => $c->is($couple));
        if ($from->equalTo($before->firstDay())) {
            $from = $others->map(fn (ClassCouple $c) => $c->lastDay()->addDay())->filter(fn ($day) => ! $day->greaterThan($from))
                ->reduce(fn ($max, $day) => $max->max($day), $couple->term->starts_on);
        }
        if (! $couple->unlinked && $to->equalTo($before->lastDay())) {
            $to = $others->map(fn (ClassCouple $c) => $c->firstDay()->subDay())->filter(fn ($day) => ! $day->lessThan($to))
                ->reduce(fn ($min, $day) => $min->min($day), $couple->term->ends_on);
        }

        return [$from, $to];
    }

    /**
     * The days a student is in the couple's class without a gap, from the
     * first enrolment that meets the couple's dates (a role change splits one
     * in two, one right after the other).
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}|null
     */
    private function stay(int $userId, ClassCouple $couple): ?array
    {
        $stay = null;
        foreach ($this->couples->enrolments($userId, $couple->dance_class_id, $couple->term_id) as $e) {
            if ($stay && $e->firstDay()->equalTo($stay[1]->addDay())) {
                $stay[1] = $e->lastDay();
            } elseif (! $stay && $e->overlaps($couple->firstDay(), $couple->lastDay())) {
                $stay = [$e->firstDay(), $e->lastDay()];
            }
        }

        return $stay;
    }

    /**
     * The new days of a couple stop where their roles don't go together: one
     * may have changed role while the other was not in the class.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    private function withRolesThatFit(ClassCouple $couple, CarbonImmutable $from, CarbonImmutable $to): array
    {
        [$ones, $others] = array_map(
            fn (int $id) => $this->couples->enrolments($id, $couple->dance_class_id, $couple->term_id),
            [$couple->first_user_id, $couple->second_user_id],
        );
        foreach ($ones->crossJoin($others) as [$one, $other]) {
            $first = $one->firstDay()->max($other->firstDay());
            $last = $one->lastDay()->min($other->lastDay());
            if (! $one->role || ! $other->role || $one->role->fits($other->role) || $first->greaterThan($last)) {
                continue;
            }
            if ($first->greaterThan($couple->lastDay())) {
                $to = $to->min($first->subDay());
            } elseif ($last->lessThan($couple->firstDay())) {
                $from = $from->max($last->addDay());
            }
        }

        return [$from, $to];
    }
}
