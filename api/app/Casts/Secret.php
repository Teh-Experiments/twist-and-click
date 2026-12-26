<?php

namespace App\Casts;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Contracts\Database\Eloquent\ComparesCastableAttributes;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

/**
 * A text kept encrypted with the school's APP_KEY, like Laravel's "encrypted"
 * cast. With another key (a new api/.env beside an old database) it can never
 * be read again, so it counts as not set: the school fills it in again,
 * instead of an error on every page that needs it.
 *
 * @implements CastsAttributes<string|null, string|null>
 */
class Secret implements CastsAttributes, ComparesCastableAttributes
{
    public function get(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        return self::read($value);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        return $value === null ? null : Crypt::encryptString($value);
    }

    /** The same text is encrypted differently each time: saving it again is no change. */
    public function compare(Model $model, string $key, mixed $firstValue, mixed $secondValue): bool
    {
        return $firstValue === $secondValue || (self::read($firstValue) !== null && self::read($firstValue) === self::read($secondValue));
    }

    /** What the database holds, or null when it can't be read. */
    public static function read(mixed $value): ?string
    {
        try {
            return is_string($value) ? Crypt::decryptString($value) : null;
        } catch (DecryptException) {
            return null;
        }
    }
}
