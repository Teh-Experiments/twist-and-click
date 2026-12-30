<?php

namespace App\Support\Security;

/**
 * Checks a minisign signature (https://jedisct1.github.io/minisign/), the way
 * releases are signed on the maintainer's computer with a key that never
 * enters CI. Only the public key ships with the app.
 */
class Minisign
{
    /**
     * Whether one of the keys signed it.
     *
     * @param  string  $signature  the whole .minisig file
     * @param  string  $publicKeys  one minisign.pub or several, one after the other
     */
    public static function verify(string $data, string $signature, string $publicKeys): bool
    {
        if (! function_exists('sodium_crypto_sign_verify_detached')) {
            return false;
        }
        foreach (self::lines($publicKeys) as $key) {
            if (self::signedWith($key, $data, $signature)) {
                return true;
            }
        }

        return false;
    }

    private static function signedWith(string $publicKey, string $data, string $signature): bool
    {
        $key = self::decode($publicKey, 42);
        $lines = preg_split('/\r?\n/', trim($signature)) ?: [];
        if ($key === null || count($lines) < 4 || ! str_starts_with($lines[2], 'trusted comment: ')) {
            return false;
        }
        $sig = self::decode($lines[1], 74);
        $global = base64_decode(trim($lines[3]), true);
        if ($sig === null || $global === false || strlen($global) !== 64 || substr($key, 0, 2) !== 'Ed') {
            return false;
        }
        $algorithm = substr($sig, 0, 2);
        $keyId = substr($sig, 2, 8);
        $signed = substr($sig, 10);
        $publicBytes = substr($key, 10);
        if ($signed === '' || $publicBytes === '' || ! hash_equals(substr($key, 2, 8), $keyId)) {
            return false;
        }
        $message = match ($algorithm) {
            'ED' => sodium_crypto_generichash($data, '', 64),
            'Ed' => $data,
            default => null,
        };
        $trusted = substr($lines[2], strlen('trusted comment: '));

        return $message !== null
            && sodium_crypto_sign_verify_detached($signed, $message, $publicBytes)
            && sodium_crypto_sign_verify_detached($global, $signed.$trusted, $publicBytes);
    }

    /** @return list<string> the lines that are not comments: the keys */
    private static function lines(string $text): array
    {
        return array_values(array_filter(
            preg_split('/\r?\n/', trim($text)) ?: [],
            fn (string $line) => ! str_starts_with($line, 'untrusted comment:'),
        ));
    }

    /** A line in base64, decoded, or null if it has another length. */
    private static function decode(string $line, int $length): ?string
    {
        $bytes = base64_decode(trim($line), true);

        return $bytes !== false && strlen($bytes) === $length ? $bytes : null;
    }
}
