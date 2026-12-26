<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * A person's name, and nothing else. Names go into emails to other people
 * ("Ana wants to be your partner"), sent from the school's own address, so a
 * line break or a web address in one would let a student write there.
 */
class PlainName implements ValidationRule
{
    private const LINE_BREAKS = '/[\n\r\v\f\x{85}\x{2028}\x{2029}]/u';

    /** Other controls, which nobody sees: they come along when a name is pasted. */
    private const HIDDEN = '/[\p{Cc}\x{202A}-\x{202E}\x{2066}-\x{2069}]/u';

    /** "https://…", "www.…", "ana@example.com" and "example.com", but not "J.Smith", "Mª.Carmen" or "MA.JOSE". */
    private const ADDRESS = '~://|\b(?i:www)\.|[\p{L}\p{N}._-]@[\p{L}\p{N}]|[\p{L}\p{N}-]\.(?:\p{Ll}{2,}|(?i:com|net|org|info|biz|app|dev|xyz|site|online|shop|top|link|click|live|club|example|test)\b)~u';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $name = (string) (is_scalar($value) ? $value : '');
        if (! self::accepts($name)) {
            $hidden = preg_match(self::LINE_BREAKS, $name) === 0 && preg_match(self::HIDDEN, $name) === 1;
            $fail(__($hidden ? 'students.name_hidden_character' : 'students.plain_name'));
        }
    }

    public static function accepts(string $name): bool
    {
        return preg_match(self::LINE_BREAKS, $name) === 0 && preg_match(self::HIDDEN, $name) === 0 && preg_match(self::ADDRESS, $name) === 0;
    }
}
