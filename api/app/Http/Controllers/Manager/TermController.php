<?php

namespace App\Http\Controllers\Manager;

use App\Enums\TermPeriod;
use App\Http\Controllers\Controller;
use App\Models\ClassPrice;
use App\Models\DanceClass;
use App\Models\Term;
use App\Models\VisitPrice;
use App\Support\Enrolment\ClassLimits;
use App\Support\Schedule\RemovalImpact;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\TermDates;
use App\Support\Schedule\TimetableLock;
use App\Support\System\AskFirst;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TermController extends Controller
{
    public function __construct(
        private readonly TermDates $dates,
        private readonly RemovalImpact $impact,
        private readonly ClassLimits $limits,
    ) {}

    /**
     * @response list<array{
     *   id: int,
     *   name: string,
     *   starts_on: string,
     *   ends_on: string,
     *   period: 'monthly'|'bimonthly'|'quarterly',
     *   prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *   price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *   bundles: list<array{
     *     price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *     price: float,
     *     name: string,
     *     classes: int
     *   }>,
     *   class_prices_count: int,
     *   class_prices: list<array{
     *     price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *     price: float,
     *     couple_price: float|null,
     *     dance_class_id: int
     *   }>,
     *   visit_price: float|null,
     *   sessions_count: int,
     *   holiday_sessions_count: int,
     *   students_count: int,
     *   current: bool
     * }>
     */
    public function index(SchoolClock $clock): JsonResponse
    {
        $current = $clock->currentTerm()?->id;
        // With its class dates, the dates a holiday cancels and the students enrolled in it.
        $terms = Term::query()
            // The prices of the classes that cost something else, shown when enrolling.
            ->with('classPrices')
            // What coming to a single class costs.
            ->addSelect(['visit_price' => VisitPrice::query()->select('price')->whereColumn('term_id', 'terms.id')->whereNull('dance_class_id')->limit(1)])
            // Classes with their own price, for any option or for a single class.
            ->addSelect(['class_prices_count' => DanceClass::query()->selectRaw('count(*)')->where(fn ($q) => $q
                ->whereExists(ClassPrice::query()->whereColumn('term_id', 'terms.id')->whereColumn('dance_class_id', 'dance_classes.id'))
                ->orWhereExists(VisitPrice::query()->whereColumn('term_id', 'terms.id')->whereColumn('dance_class_id', 'dance_classes.id')))])
            ->withCount([
                'sessions',
                'sessions as holiday_sessions_count' => fn ($q) => $q->whereNotNull('holiday_id'),
                'enrolments as students_count' => fn ($q) => $q->select(DB::raw('count(distinct user_id)')),
            ])
            ->orderByDesc('starts_on')
            ->get()
            // The one running today, or else the next one, or else the last one.
            ->each(fn (Term $t) => $t->setAttribute('current', $t->id === $current));

        return response()->json($terms);
    }

    /**
     * @response JsonResponse<array{
     *   id: int,
     *   name: string,
     *   starts_on: string,
     *   ends_on: string,
     *   period: 'monthly'|'bimonthly'|'quarterly',
     *   prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *   price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *   bundles: list<array{
     *     price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *     price: float,
     *     name: string,
     *     classes: int
     *   }>,
     *   sessions_count: int
     * }, 201>
     */
    public function store(Request $request): JsonResponse
    {
        $limits = $this->validatedLimits($request);
        $term = TimetableLock::change(function () use ($request, $limits) {
            $term = Term::query()->create($this->validated($request));
            $this->copyFromBefore($term);
            $this->limits->save($term, $limits);
            $this->dates->save($term);

            return $term->load(['prices', 'bundles']);
        });

        return response()->json($term->loadCount('sessions'), 201);
    }

    /**
     * New dates remove the classes left outside. When students lose an
     * enrolment, a notice or a spot with them, it is only saved once the
     * manager confirms, after seeing what goes.
     *
     * @response array{
     *   id: int,
     *   name: string,
     *   starts_on: string,
     *   ends_on: string,
     *   period: 'monthly'|'bimonthly'|'quarterly',
     *   prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *   price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *   bundles: list<array{
     *     price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *     price: float,
     *     name: string,
     *     classes: int
     *   }>,
     *   sessions_count: int
     * }
     */
    public function update(Request $request, Term $term): JsonResponse
    {
        $limits = $this->validatedLimits($request);

        return TimetableLock::change(function () use ($request, $term, $limits) {
            $term = Term::query()->findOrFail($term->id);
            $term->fill($this->validated($request, $term));
            $question = $this->dates->question($term);
            if ($question && ! $request->boolean('confirm')) {
                return AskFirst::about($question);
            }
            $this->limits->save($term, $limits);
            $this->dates->save($term);

            return response()->json($term->loadCount('sessions'));
        });
    }

    /** Asks first, like update, when it has students. */
    public function destroy(Request $request, Term $term): Response|JsonResponse
    {
        $hasPast = $term->sessions()->where('starts_at', '<=', CarbonImmutable::now())->exists();
        abort_if($hasPast, 422, __('school.term_has_history'));
        $confirmed = $request->boolean('confirm');
        $question = TimetableLock::change(function () use ($confirmed, $term) {
            $term = Term::query()->findOrFail($term->id);
            $question = $confirmed ? null : $this->impact->ofDeleting($term, 'school.term_delete_removes');
            if ($question === null) {
                $term->delete();
            }

            return $question;
        });

        return $question ? AskFirst::about($question) : response()->noContent();
    }

    /**
     * How many students the classes take in the term: only those sent change,
     * and an empty number goes back to the room's capacity.
     *
     * @return list<array{dance_class_id: int, max_students: int|null}>
     */
    private function validatedLimits(Request $request): array
    {
        $data = $request->validate([
            'limits' => ['sometimes', 'array', 'max:1000'],
            'limits.*.dance_class_id' => ['required', 'integer', 'distinct'],
            'limits.*.max_students' => ['present', 'nullable', 'integer', 'min:1', 'max:1000'],
        ]);

        return array_map(fn (array $l) => [
            'dance_class_id' => (int) $l['dance_class_id'],
            'max_students' => $l['max_students'] === null ? null : (int) $l['max_students'],
        ], array_values($data['limits'] ?? []));
    }

    /**
     * A new term starts with the prices of the term before it (its options,
     * the default one, the classes' own, its bundles and those for a single
     * class) and with how many students its classes take in the latest one,
     * so a school that keeps them sets nothing.
     */
    private function copyFromBefore(Term $term): void
    {
        $this->limits->start($term);
        $previous = $term->previous();
        if (! $previous) {
            return;
        }
        $term->update(['price_unit' => $previous->price_unit]);
        $previous->prices->each(fn ($p) => $term->prices()->create($p->only(['price_unit', 'price', 'couple_price'])));
        $previous->classPrices()->each(fn ($p) => $term->classPrices()->create($p->only(['dance_class_id', 'price_unit', 'price', 'couple_price'])));
        $previous->bundles->each(fn ($b) => $term->bundles()->create($b->only(['name', 'classes', 'price_unit', 'price'])));
        $previous->visitPrices->each(fn ($p) => $term->visitPrices()->create($p->only(['dance_class_id', 'price'])));
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Term $term = null): array
    {
        if ($term && $request->hasAny(['starts_on', 'ends_on'])) {
            $request->mergeIfMissing(['starts_on' => $term->starts_on->toDateString(), 'ends_on' => $term->ends_on->toDateString()]);
        }
        $data = $request->validate([
            // Not sent, it stays as it is: another manager may have just changed it.
            'name' => [$term ? 'filled' : 'required', 'string', 'max:80'],
            // A slip in the year, such as 0227 or 20277.
            'starts_on' => [$term ? 'filled' : 'required', 'date_format:Y-m-d', 'after_or_equal:2000-01-01', 'before_or_equal:2099-12-31'],
            'ends_on' => [$term ? 'filled' : 'required', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
            'period' => [$term ? 'filled' : 'required', Rule::enum(TermPeriod::class)],
        ]);

        if (! isset($data['starts_on'])) {
            return $data;
        }

        // A slip in the year would fill the calendar with thousands of dates.
        $changed = $term?->ends_on->toDateString() !== $data['ends_on'] || $term->starts_on->toDateString() !== $data['starts_on'];
        if ($changed && CarbonImmutable::parse($data['ends_on'])->greaterThan(CarbonImmutable::parse($data['starts_on'])->addYear())) {
            throw ValidationException::withMessages(['ends_on' => __('school.term_too_long')]);
        }

        // Terms may not overlap: each dated session belongs to exactly one term.
        $overlap = Term::query()
            ->when($term, fn ($q) => $q->whereKeyNot($term->id))
            ->where('starts_on', '<=', $data['ends_on'])
            ->where('ends_on', '>=', $data['starts_on'])
            ->first();

        if ($overlap) {
            throw ValidationException::withMessages([
                'starts_on' => __('school.term_overlap', ['name' => $overlap->name]),
            ]);
        }

        return $data;
    }
}
