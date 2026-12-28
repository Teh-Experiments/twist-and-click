<?php

namespace App\Support\Enrolment;

use App\Http\Resources\ClassSummary;
use App\Models\ClassPrice;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use Illuminate\Support\Facades\DB;

/**
 * What a term costs: its price options and bundles, and the classes that
 * have a price of their own in it. Also what coming to a single class costs.
 */
class TermPrices
{
    /**
     * Listed are the active classes, those with dates in the term and those
     * with a price there.
     *
     * @return array<string, mixed>
     */
    public function of(Term $term): array
    {
        $own = $term->classPrices()->get()->groupBy('dance_class_id');
        $visits = $term->visitPrices()->get();
        $classes = DanceClass::query()->with(['discipline', 'level', 'room'])
            ->where(fn ($q) => $q->where('active', true)
                ->orWhereHas('sessions', fn ($s) => $s->where('term_id', $term->id))
                ->orWhereIn('id', $own->keys()->merge($visits->pluck('dance_class_id')->filter())))
            ->get()
            ->sortBy(fn (DanceClass $c) => [$c->discipline->name, $c->level->position, $c->weekday, $c->starts_at]);

        return [
            'term' => ['id' => $term->id, 'name' => $term->name, 'price_unit' => $term->price_unit],
            'options' => $term->prices,
            'visit_price' => $visits->firstWhere('dance_class_id', null)?->price,
            'bundles' => $term->bundleOffers(),
            'classes' => $classes->map(fn (DanceClass $c) => [
                'class' => ClassSummary::of($c),
                'prices' => $own->get($c->id, collect())
                    ->map(fn (ClassPrice $p) => ['price_unit' => $p->price_unit, 'price' => $p->price, 'couple_price' => $p->couple_price])->values(),
                'visit_price' => $visits->firstWhere('dance_class_id', $c->id)?->price,
            ])->values(),
        ];
    }

    /**
     * How many students would pay another way with only these options: theirs
     * is one the term offers now and would not any more.
     *
     * @param  list<string>  $offered
     */
    public function moved(Term $term, array $offered): int
    {
        return Enrolment::query()->where('term_id', $term->id)->get(['user_id', 'price_unit'])
            ->filter(function (Enrolment $e) use ($term, $offered) {
                $unit = $term->optionFor($e->price_unit)?->price_unit->value;

                return $unit !== null && ! in_array($unit, $offered, true);
            })->unique('user_id')->count();
    }

    /**
     * Puts these prices in place of the term's. A class's or a bundle's
     * price for an option the term does not offer has no use, so it goes.
     *
     * @param  list<array{price_unit: string, price: float|int|string, couple_price?: float|int|string|null}>  $options
     * @param  string|null  $default  the option new enrolments get; the first one with null
     * @param  list<array{dance_class_id: int, prices: list<array{price_unit: string, price: float|int|string|null, couple_price?: float|int|string|null}>}>  $classes
     * @param  list<array{name: string, classes: int, prices: list<array{price_unit: string, price: float|int|string|null}>}>|null  $bundles  null leaves those there are
     */
    public function replace(Term $term, array $options, ?string $default, array $classes, ?array $bundles): void
    {
        $offered = array_column($options, 'price_unit');
        $useful = fn (array $price) => $price['price'] !== null && in_array($price['price_unit'], $offered, true);

        DB::transaction(function () use ($term, $options, $default, $classes, $bundles, $offered, $useful) {
            $term->refresh();
            $before = $term->price_unit->value;
            $now = $default ?? $offered[0] ?? $before;
            if ($now !== $before && in_array($before, $offered, true) && $term->offers($term->price_unit)) {
                // The new one is for new enrolments: whoever pays the usual way goes on paying it.
                $term->enrolments()->whereNull('price_unit')->update(['price_unit' => $before]);
            }
            $term->update(['price_unit' => $now]);
            $term->prices()->delete();
            $term->prices()->createMany($options);

            $term->classPrices()->delete();
            foreach ($classes as $class) {
                foreach (array_filter($class['prices'], $useful) as $price) {
                    $term->classPrices()->create(['dance_class_id' => $class['dance_class_id']] + $price);
                }
            }

            $term->bundles()->whereNotIn('price_unit', $offered)->delete();
            if ($bundles === null) {
                return;
            }
            $term->bundles()->delete();
            foreach ($bundles as $bundle) {
                foreach (array_filter($bundle['prices'], $useful) as $price) {
                    $term->bundles()->create(['name' => $bundle['name'], 'classes' => $bundle['classes']] + $price);
                }
            }
        }, attempts: 3);
    }

    /**
     * Puts these prices for a single class in place of the term's: one for
     * any class, and those of the classes that cost something else.
     *
     * @param  list<array{dance_class_id: int, visit_price?: float|int|string|null}>  $classes
     */
    public function replaceVisits(Term $term, float|int|string|null $price, array $classes): void
    {
        $all = [['dance_class_id' => null, 'visit_price' => $price], ...$classes];
        DB::transaction(function () use ($term, $all) {
            $term->visitPrices()->delete();
            foreach ($all as $row) {
                if (($row['visit_price'] ?? null) !== null) {
                    $term->visitPrices()->create(['dance_class_id' => $row['dance_class_id'], 'price' => $row['visit_price']]);
                }
            }
        }, attempts: 3);
    }
}
