<?php

namespace App\Rules;

use App\Enums\Role;
use App\Support\System\Languages;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Exists;
use Illuminate\Validation\Rules\In;

/**
 * What the app asks of a person's details, the same wherever they are typed.
 * When $changing someone, what is not sent stays as it is: another manager
 * may have just changed it.
 */
class PersonRules
{
    /** @return list<string|ValidationRule> */
    public static function name(bool $changing = false): array
    {
        return [$changing ? 'filled' : 'required', 'string', 'max:120', new PlainName];
    }

    /**
     * Whether it is free is asked apart: some may only know after giving their password.
     *
     * @param  string|null  $current  the one they have, which is left alone
     * @return list<string|ValidationRule>
     */
    public static function email(bool $changing = false, ?string $current = null): array
    {
        return ['bail', $changing ? 'filled' : 'required', 'email', 'max:255', new EmailWithDomain($current)];
    }

    /** @return list<string> */
    public static function phone(): array
    {
        return ['nullable', 'string', 'max:40'];
    }

    /** @return list<string|In> */
    public static function locale(): array
    {
        return ['nullable', Rule::in(Languages::ALL)];
    }

    /**
     * The password of whoever is asking, for what can't be undone or must not be done from a borrowed session.
     *
     * @return list<string>
     */
    public static function ownPassword(): array
    {
        return ['bail', 'required', 'string', 'current_password'];
    }

    /**
     * The id of a student, but not of one whose data was deleted.
     *
     * @return list<string|Exists>
     */
    public static function student(): array
    {
        return ['integer', self::exists(Role::Student)];
    }

    /** @return list<string|Exists> */
    public static function teacher(): array
    {
        return ['integer', self::exists(Role::Teacher)];
    }

    private static function exists(Role $role): Exists
    {
        return Rule::exists('users', 'id')->where('role', $role->value)->whereNull('erased_at');
    }
}
