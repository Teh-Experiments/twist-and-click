<?php

namespace App\Support\Stats;

use App\Models\ClassCouple;
use App\Models\Enrolment;
use App\Models\Term;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** Which days of an enrolment are danced with a partner, for the price a couple pays. */
final class IncomeCouples
{
    /** @param  Collection<int, ClassCouple>  $couples */
    private function __construct(private readonly Collection $couples, private readonly bool $projected) {}

    /** A term's couples. */
    public static function of(Term $term): self
    {
        return new self(ClassCouple::query()->with('term')->where('term_id', $term->id)->orderBy('id')->get(), false);
    }

    /**
     * The couples who would go on together if everyone in $renewals does,
     * also with a partner who is in the new term already. Not when either of
     * them has another partner there by now.
     *
     * @param  Collection<int, Enrolment>  $renewals
     * @param  Collection<int, Enrolment>  $renewed  those of the new term
     * @param  self  $now  the new term's couples
     */
    public static function renewing(Collection $renewals, Collection $renewed, self $now): self
    {
        $who = fn (int $userId, int $classId) => $userId.'-'.$classId;
        $here = $renewed->map(fn (Enrolment $e) => $who($e->user_id, $e->dance_class_id))->flip();
        $expected = $renewals->keyBy(fn (Enrolment $e) => $who($e->user_id, $e->dance_class_id));

        $couples = fn () => ClassCouple::query()->with('term')->whereIn('term_id', $renewals->pluck('term_id')->unique())->orderBy('id');
        $all = $couples()->get();
        // One of them was in a couple in a later term, also one that ended since: that one counts.
        $over = fn (ClassCouple $c) => $all->contains(fn (ClassCouple $n) => $n->dance_class_id === $c->dance_class_id
            && $n->term->starts_on->greaterThan($c->term->starts_on) && ($n->has($c->first_user_id) || $n->has($c->second_user_id)));

        return new self($couples()->toTermEnd()->get()->reject($over)
            ->filter(function (ClassCouple $c) use ($here, $expected, $who, $now) {
                $both = [$who($c->first_user_id, $c->dance_class_id), $who($c->second_user_id, $c->dance_class_id)];
                // Linked in the last term they were both in: they may dance apart since.
                $last = $expected->only($both)->sortBy(fn (Enrolment $e) => $e->term->starts_on->toDateString())->first();

                return $last?->term_id === $c->term_id
                    && ! $now->couples->contains(fn (ClassCouple $n) => $n->dance_class_id === $c->dance_class_id && ($n->has($c->first_user_id) || $n->has($c->second_user_id)))
                    && collect($both)->every(fn (string $k) => $expected->has($k) || $here->has($k));
            }), true);
    }

    /** Is the student of this enrolment in a couple of its class? */
    public function have(Enrolment $e): bool
    {
        return $this->couples->contains(fn (ClassCouple $c) => $c->dance_class_id === $e->dance_class_id && $c->has($e->user_id));
    }

    /**
     * An enrolment's days from $first to $last in stretches: alone, or in a
     * couple (its id).
     *
     * @return list<array{first: CarbonImmutable, last: CarbonImmutable, couple: int|null}>
     */
    public function split(Enrolment $e, CarbonImmutable $first, CarbonImmutable $last): array
    {
        $out = [];
        $day = $first;
        $mine = $this->couples
            ->filter(fn (ClassCouple $c) => $c->dance_class_id === $e->dance_class_id && $c->has($e->user_id))
            ->sortBy(fn (ClassCouple $c) => $c->firstDay()->toDateString());
        foreach ($mine as $c) {
            // Someone going on to the next term does so for all of it.
            $from = $this->projected ? $first : $c->firstDay()->max($day);
            $to = $this->projected ? $last : $c->lastDay()->min($last);
            if ($from->greaterThan($to)) {
                continue;
            }
            if ($from->greaterThan($day)) {
                $out[] = ['first' => $day, 'last' => $from->subDay(), 'couple' => null];
            }
            $out[] = ['first' => $from, 'last' => $to, 'couple' => $c->id];
            $day = $to->addDay();
        }
        if (! $day->greaterThan($last)) {
            $out[] = ['first' => $day, 'last' => $last, 'couple' => null];
        }

        return $out;
    }
}
