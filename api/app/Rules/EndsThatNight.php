<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Arr;

/**
 * The hour an event ends, beside the one it starts. An end before the start
 * is after midnight ("23:00 to 02:00"); more than twelve hours that way is a
 * slip ("20:00 to 19:00"), unless the date has a last day.
 */
class EndsThatNight implements DataAwareRule, ValidationRule
{
    /** The longest night, in minutes. */
    private const LONGEST = 720;

    /** @var array<string, mixed> */
    private array $data = [];

    /** @param  array<string, mixed>  $data */
    public function setData(array $data): static
    {
        $this->data = $data;

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $date = Arr::get($this->data, substr($attribute, 0, (int) strrpos($attribute, '.')));
        $start = self::minutes($date['starts_at'] ?? null);
        $end = self::minutes($value);
        if ($start === null || $end === null || ! empty($date['ends_on']) || $end > $start) {
            return;
        }
        if ($end + 1440 - $start > self::LONGEST) {
            $fail(__('validation.ends_that_night'));
        }
    }

    private static function minutes(mixed $time): ?int
    {
        return is_string($time) && preg_match('/^(\d{2}):(\d{2})$/', $time, $m) ? 60 * (int) $m[1] + (int) $m[2] : null;
    }
}
