<?php

namespace App\Casts;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Crypt;

/**
 * A list of texts kept encrypted: see Secret.
 *
 * @implements CastsAttributes<list<string>|null, list<string>|null>
 */
class SecretList implements CastsAttributes
{
    /** @return list<string>|null */
    public function get(Model $model, string $key, mixed $value, array $attributes): ?array
    {
        $text = Secret::read($value);

        return $text === null ? null : json_decode($text, true);
    }

    public function set(Model $model, string $key, mixed $value, array $attributes): ?string
    {
        return $value === null ? null : Crypt::encryptString(json_encode($value, JSON_THROW_ON_ERROR));
    }
}
