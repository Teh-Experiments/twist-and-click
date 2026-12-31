<?php

namespace App\Http\Controllers\Manager;

use App\Enums\PriceUnit;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Models\Term;
use App\Support\Enrolment\TermPrices;
use App\Support\Schedule\RemovalImpact;
use App\Support\System\AskFirst;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * A term's prices for one weekly class: the options it offers, one per unit
 * (for example 50 a month or 140 a quarter, cheaper for paying at once), the
 * one new enrolments get, and the classes that cost something else in it,
 * per option. Either can have a price for a couple: what two students
 * enrolled as partners in the class pay together. Listed are the active classes, those with dates in the term
 * and those with a price there. Also its bundles: a price per option for a
 * number of weekly classes taken together (see Income), and what someone
 * not enrolled pays to come to a single class.
 */
class TermPriceController extends Controller
{
    /** Room for currencies with many zeros: a term can cost 1,500,000 pesos. */
    public const MAX = 'max:999999999';

    public function __construct(private readonly TermPrices $prices, private readonly RemovalImpact $impact) {}

    /**
     * @response array{
     *   term: array{id: int, name: string, price_unit: 'term'|'quarter'|'month'|'week'|'class'},
     *   options: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *   visit_price: float|null,
     *   bundles: list<array{
     *     name: string,
     *     classes: int,
     *     prices: list<array{price_unit: 'term'|'quarter'|'month'|'week', price: float}>
     *   }>,
     *   classes: list<array{
     *     class: ClassSummary,
     *     prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *     visit_price: float|null
     *   }>
     * }
     */
    public function show(Term $term): JsonResponse
    {
        return response()->json($this->prices->of($term));
    }

    /**
     * @response array{
     *   term: array{id: int, name: string, price_unit: 'term'|'quarter'|'month'|'week'|'class'},
     *   options: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *   visit_price: float|null,
     *   bundles: list<array{
     *     name: string,
     *     classes: int,
     *     prices: list<array{price_unit: 'term'|'quarter'|'month'|'week', price: float}>
     *   }>,
     *   classes: list<array{
     *     class: ClassSummary,
     *     prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *     visit_price: float|null
     *   }>
     * }
     */
    public function update(Request $request, Term $term): JsonResponse
    {
        $data = $request->validate([
            'options' => ['present', 'array', 'max:5'],
            'options.*.price_unit' => ['required', 'distinct', Rule::enum(PriceUnit::class)],
            'options.*.price' => ['required', 'numeric', 'min:0', self::MAX],
            // What a couple pays together; empty: each pays the price.
            'options.*.couple_price' => ['sometimes', 'nullable', 'numeric', 'min:0', self::MAX],
            // The option new enrolments get; the first one when empty.
            'price_unit' => ['sometimes', 'nullable', Rule::enum(PriceUnit::class)],
            'classes' => ['present', 'array'],
            'classes.*.dance_class_id' => ['required', 'integer', 'distinct', 'exists:dance_classes,id'],
            'classes.*.prices' => ['present', 'array'],
            'classes.*.prices.*.price_unit' => ['required', Rule::enum(PriceUnit::class)],
            // Empty: the class costs the term's price for that option.
            'classes.*.prices.*.price' => ['present', 'nullable', 'numeric', 'min:0', self::MAX],
            // Only for a class with its own price; empty: each of a couple pays it.
            'classes.*.prices.*.couple_price' => ['sometimes', 'nullable', 'numeric', 'min:0', self::MAX],
            // Coming to a single class without being enrolled. Missing: those prices stay as they are.
            'visit_price' => ['sometimes', 'nullable', 'numeric', 'min:0', self::MAX],
            // Empty: the class costs the term's price for it.
            'classes.*.visit_price' => ['sometimes', 'nullable', 'numeric', 'min:0', self::MAX],
            // Missing: the bundles stay as they are.
            'bundles' => ['sometimes', 'array', 'max:10'],
            'bundles.*.name' => ['required', 'string', 'max:60'],
            'bundles.*.classes' => ['required', 'integer', 'min:1', 'max:7', 'distinct'],
            'bundles.*.prices' => ['present', 'array'],
            // Not per class date: a bundle is a price for so many classes a week.
            'bundles.*.prices.*.price_unit' => ['required', Rule::enum(PriceUnit::class)->except(PriceUnit::Lesson)],
            // Empty: the bundle has no price for that option.
            'bundles.*.prices.*.price' => ['present', 'nullable', 'numeric', 'min:0', self::MAX],
            // Accepts that whoever paid by an option that goes will pay another way.
            'confirm' => ['sometimes', 'boolean'],
        ]);

        $offered = array_column($data['options'], 'price_unit');
        $default = $data['price_unit'] ?? null;
        if ($default !== null && ! in_array($default, $offered, true)) {
            throw ValidationException::withMessages(['price_unit' => __('school.price_not_offered', ['term' => $term->name])]);
        }

        if (! $request->boolean('confirm') && $students = $this->prices->moved($term, $offered)) {
            return AskFirst::about([
                'message' => trans_choice($offered === [] ? 'school.prices_none_left' : 'school.prices_moved', $students),
                'confirm_required' => true,
                'impact' => $this->impact->of(collect(), $students),
            ]);
        }

        DB::transaction(function () use ($term, $data, $default) {
            $this->prices->replace($term, $data['options'], $default, $data['classes'], $data['bundles'] ?? null);
            if (array_key_exists('visit_price', $data)) {
                $this->prices->replaceVisits($term, $data['visit_price'], $data['classes']);
            }
        }, attempts: 3);

        return response()->json($this->prices->of($term->refresh()->load(['prices', 'bundles'])));
    }
}
