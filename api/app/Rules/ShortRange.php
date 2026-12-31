<?php

namespace App\Rules;

use Carbon\CarbonImmutable;
use Carbon\Exceptions\InvalidFormatException;
use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * The end of a range of dates, not too long after its start. By default a
 * calendar's: at most two months, so one request never loads more sessions
 * than a calendar can show.
 */
class ShortRange implements DataAwareRule, ValidationRule
{
    public const DAYS = 62;

    /** @var array<string, mixed> */
    private array $data = [];

    public function __construct(
        private readonly string $from = 'from',
        private readonly int $days = self::DAYS,
        private readonly string $message = 'school.range_too_long',
    ) {}

    /**
     * The rules of the dates a calendar shows.
     *
     * @return array<string, list<string|self>>
     */
    public static function rules(): array
    {
        return [
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', new self],
        ];
    }

    /** @param  array<string, mixed>  $data */
    public function setData(array $data): static
    {
        $this->data = $data;

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $from = $this->data[$this->from] ?? null;
        if (! is_string($from) || ! is_string($value)) {
            return;
        }
        try {
            $days = CarbonImmutable::parse($from)->diffInDays(CarbonImmutable::parse($value));
        } catch (InvalidFormatException) {
            return;
        }
        if ($days > $this->days) {
            $fail(__($this->message));
        }
    }
}
