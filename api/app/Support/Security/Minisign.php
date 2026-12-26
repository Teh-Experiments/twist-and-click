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
     * @param  string  $publicKey  the second line of minisign.pub (or the whole file)
     * @param  string  $signature  the whole .minisig file
     */
    public static function verify(string $data, string $signature, string $publicKey): bool
    {
        if (! function_exists('sodium_crypto_sign_verify_detached')) {
            return false;
        }
        $key = self::decodeLine($publicKey, 42);
        $lines = preg_split('/\r?\n/', trim($signature)) ?: [];
        if ($key === null || count($lines) < 4 || ! str_starts_with($lines[2], 'trusted comment: ')) {
            return false;
        }
        $sig = self::decodeLine($lines[1], 74);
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

    /** The base64 line of a key or signature file, decoded, or null if it has another length. */
    private static function decodeLine(string $text, int $length): ?string
    {
        $lines = array_values(array_filter(
            preg_split('/\r?\n/', trim($text)) ?: [],
            fn (string $line) => ! str_starts_with($line, 'untrusted comment:'),
        ));
        $bytes = base64_decode(trim($lines[0] ?? ''), true);

        return $bytes !== false && strlen($bytes) === $length ? $bytes : null;
    }
}
