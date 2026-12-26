<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Http\Middleware\TransformsRequest;

/**
 * Takes the NUL bytes out of everything sent. No keyboard types them, and PHP
 * refuses to read a date or hash a password that has one: the answer was an
 * error page instead of a message.
 */
class StripNullBytes extends TransformsRequest
{
    protected function transform($key, $value): mixed
    {
        return is_string($value) ? str_replace("\0", '', $value) : $value;
    }
}
