<?php

namespace App\Support\Stats;

use App\Enums\PriceUnit;
use App\Models\ClassPrice;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\TermBundle;
use Carbon\CarbonImmutable;

/**
 * What one enrolment owes in a term, by the rules in TermCharges: the option
 * it chose (or the default), at its class's own price or else the term's, and
 * from which day to which.
 *
 * @phpstan-type Stretch array{of: self, first: CarbonImmutable, last: CarbonImmutable, couple: int|null}
 */
final readonly class OwedClass
{
    private function __construct(
        public Enrolment $enrolment,
        /** Of an earlier term, and expected for all of this one. */
        public bool $renews,
        /** Whose prices apply: this term's, or those they pay now when it has none. */
        public Term $pricing,
        /** What the price is for. */
        public PriceUnit $unit,
        public float $price,
        /** What a couple pays together, if it has a price of its own. */
        public ?float $forTwo,
        /** The term's bundles count this class: not one with its own price, nor paid per class date. */
        public bool $inBundles,
        public CarbonImmutable $first,
        public CarbonImmutable $last,
    ) {}

    /** Null when neither term has a price. */
    public static function of(Enrolment $e, Term $term): ?self
    {
        $renews = $e->term_id !== $term->id;
        $pricing = $renews && $term->prices->isEmpty() ? $e->term : $term;
        $option = $pricing->optionFor($e->price_unit);
        if ($option === null) {
            return null;
        }
        $unit = $option->price_unit;
        $own = $pricing->classPrices->first(fn (ClassPrice $p) => $p->dance_class_id === $e->dance_class_id && $p->price_unit === $unit);

        return new self($e, $renews, $pricing, $unit, ($own ?? $option)->price, ($own ?? $option)->couple_price,
            inBundles: $own === null && $unit !== PriceUnit::Lesson && $pricing->bundles->contains(fn (TermBundle $b) => $b->price_unit === $unit),
            first: $renews ? $term->starts_on : $e->firstDay(),
            last: $renews ? $term->ends_on : $e->lastDay(),
        );
    }

    /**
     * Its days, those with a partner and those alone apart when a couple has a price.
     *
     * @return list<Stretch>
     */
    public function stretches(IncomeCouples $couples): array
    {
        $days = $this->forTwo === null ? [['first' => $this->first, 'last' => $this->last, 'couple' => null]]
            : $couples->split($this->enrolment, $this->first, $this->last);

        return array_map(fn (array $s) => ['of' => $this] + $s, $days);
    }
}
