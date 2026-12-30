<?php

namespace App\Models;

use App\Casts\PlainDate;
use App\Enums\PriceUnit;
use App\Enums\TermPeriod;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'starts_on', 'ends_on', 'period', 'price_unit'])]
#[Hidden(['created_at', 'updated_at'])]
class Term extends Model
{
    protected $attributes = ['price_unit' => 'term'];

    /** Every term is shown with the prices and bundles it offers. */
    protected $with = ['prices', 'bundles'];

    protected function casts(): array
    {
        return [
            'starts_on' => PlainDate::class,
            'ends_on' => PlainDate::class,
            'period' => TermPeriod::class,
            // The price option new enrolments get (one of its prices' units).
            'price_unit' => PriceUnit::class,
            // Only in the list of terms (see TermController::index).
            'visit_price' => 'float',
        ];
    }

    /** The one that runs that day; terms never overlap. */
    public static function runningOn(CarbonImmutable $day): ?self
    {
        return self::query()->where('starts_on', '<=', $day->toDateString())->where('ends_on', '>=', $day->toDateString())->first();
    }

    /** The one that runs that day, or else the next one to start, or else the last one. */
    public static function current(CarbonImmutable $day): ?self
    {
        return self::runningOn($day)
            ?? self::query()->where('starts_on', '>', $day->toDateString())->orderBy('starts_on')->first()
            ?? self::lastToStart();
    }

    /** The last one there is. */
    public static function lastToStart(): ?self
    {
        return self::query()->orderByDesc('starts_on')->first();
    }

    public function previous(): ?self
    {
        return self::query()->where('starts_on', '<', $this->starts_on->toDateString())->orderByDesc('starts_on')->first();
    }

    public function next(): ?self
    {
        return self::query()->where('starts_on', '>', $this->starts_on->toDateString())->orderBy('starts_on')->first();
    }

    /** @return HasMany<Enrolment, $this> */
    public function enrolments(): HasMany
    {
        return $this->hasMany(Enrolment::class);
    }

    /**
     * The prices it offers for one weekly class, one per unit (a month, a quarter...).
     *
     * @return HasMany<TermPrice, $this>
     */
    public function prices(): HasMany
    {
        return $this->hasMany(TermPrice::class)->orderBy('id');
    }

    /**
     * The option an enrolment pays: its own if the term offers it, else the
     * default one, else the first. Null when the term has no price.
     */
    public function optionFor(?PriceUnit $chosen): ?TermPrice
    {
        return $this->prices->first(fn (TermPrice $p) => $p->price_unit === $chosen)
            ?? $this->prices->first(fn (TermPrice $p) => $p->price_unit === $this->price_unit)
            ?? $this->prices->first();
    }

    /** Whether the term has a price for this unit. */
    public function offers(?PriceUnit $unit): bool
    {
        return $unit !== null && $this->prices->contains(fn (TermPrice $p) => $p->price_unit === $unit);
    }

    /**
     * Its prices for several weekly classes taken together, one row per
     * bundle and option, the fewest classes first.
     *
     * @return HasMany<TermBundle, $this>
     */
    public function bundles(): HasMany
    {
        return $this->hasMany(TermBundle::class)->orderBy('classes')->orderBy('id');
    }

    /**
     * What $classes weekly classes cost together for an option: the biggest
     * bundle that fits, again for what is left, and $single each for any
     * class no bundle covers. With the bundles' names, one per bundle used.
     *
     * @return array{0: float, 1: list<string>}
     */
    public function bundleCost(int $classes, PriceUnit $unit, float $single): array
    {
        $bundles = $this->bundles->filter(fn (TermBundle $b) => $b->price_unit === $unit)->sortByDesc('classes');
        $cost = 0.0;
        $names = [];
        while ($classes > 0) {
            $fit = $bundles->first(fn (TermBundle $b) => $b->classes <= $classes);
            if (! $fit) {
                $cost += $classes * $single;
                break;
            }
            $cost += $fit->price;
            $names[] = $fit->name;
            $classes -= $fit->classes;
        }

        return [$cost, $names];
    }

    /**
     * Its bundles as the app shows them: one per number of classes, with a
     * price per option.
     *
     * @return list<array{name: string, classes: int, prices: list<array{price_unit: PriceUnit, price: float}>}>
     */
    public function bundleOffers(): array
    {
        return $this->bundles->groupBy('classes')->map(fn ($rows) => [
            'name' => $rows->first()->name,
            'classes' => $rows->first()->classes,
            'prices' => $rows->map(fn (TermBundle $b) => ['price_unit' => $b->price_unit, 'price' => $b->price])->values()->all(),
        ])->values()->all();
    }

    /** @return HasMany<ClassPrice, $this> */
    public function classPrices(): HasMany
    {
        return $this->hasMany(ClassPrice::class);
    }

    /**
     * What coming to a single class costs: the term's price (without a
     * class) and those of the classes that cost something else.
     *
     * @return HasMany<VisitPrice, $this>
     */
    public function visitPrices(): HasMany
    {
        return $this->hasMany(VisitPrice::class);
    }

    /**
     * What someone pays to come to a single date of a class: the class's
     * price for it, else the term's, else what a student who pays per class
     * date owes for one. Null when it has none of them.
     */
    public function visitPriceOf(int $classId): ?float
    {
        $visit = $this->visitPrices->firstWhere('dance_class_id', $classId) ?? $this->visitPrices->firstWhere('dance_class_id', null);
        if ($visit !== null) {
            return $visit->price;
        }
        $perDate = $this->prices->first(fn (TermPrice $p) => $p->price_unit === PriceUnit::Lesson);
        $own = $perDate ? $this->classPrices->first(fn (ClassPrice $p) => $p->dance_class_id === $classId && $p->price_unit === PriceUnit::Lesson) : null;

        return ($own ?? $perDate)?->price;
    }

    /** @return HasMany<ClassSession, $this> */
    public function sessions(): HasMany
    {
        return $this->hasMany(ClassSession::class);
    }
}
