<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * An address the invitation can reach: "ana@gmailcom" is a valid one by the
 * standard (a computer of the local network), but always a slip here. The
 * address someone already has is left alone, so the rest can still be saved.
 */
class EmailWithDomain implements ValidationRule
{
    public function __construct(private readonly ?string $current = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $email = is_scalar($value) ? trim((string) $value) : '';
        if ($this->current !== null && mb_strtolower($email) === mb_strtolower($this->current)) {
            return;
        }
        if (preg_match('/@[^@]*[^@.]\.[^@.]{2,}$/u', $email) !== 1) {
            $fail('validation.email')->translate();
        }
    }
}
