<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * One of the two keys a browser gives with its address for notifications, as
 * base64url: the public key (a point of the P-256 curve) or the 16 secret
 * bytes that go with it. A wrong one would only fail much later, when the
 * first notification is encrypted.
 */
class BrowserKey implements ValidationRule
{
    /** What goes before the 65 bytes of the point to make it a key OpenSSL can read. */
    private const P256 = '3059301306072a8648ce3d020106082a8648ce3d030107034200';

    private function __construct(private readonly bool $public) {}

    public static function public(): self
    {
        return new self(true);
    }

    public static function secret(): self
    {
        return new self(false);
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $bytes = is_string($value) && preg_match('/^[A-Za-z0-9_-]+$/', $value) === 1 ? (string) base64_decode(strtr($value, '-_', '+/')) : '';
        if (! ($this->public ? self::isPoint($bytes) : strlen($bytes) === 16)) {
            $fail(__('push.browser_key'));
        }
    }

    private static function isPoint(string $bytes): bool
    {
        if (strlen($bytes) !== 65 || $bytes[0] !== "\x04") {
            return false;
        }

        return openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode(hex2bin(self::P256).$bytes), 64, "\n").'-----END PUBLIC KEY-----') !== false;
    }
}
