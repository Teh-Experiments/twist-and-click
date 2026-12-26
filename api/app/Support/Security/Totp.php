<?php

namespace App\Support\Security;

use Carbon\CarbonImmutable;

/**
 * Time-based one-time passwords (RFC 6238), as made by Google Authenticator,
 * Microsoft Authenticator, 1Password and the like: 6 digits from a shared
 * secret and the time, a new one every 30 seconds.
 */
class Totp
{
    private const PERIOD = 30;

    private const DIGITS = 6;

    private const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    /** A new secret, in the base32 the apps expect (160 bits). */
    public function secret(): string
    {
        $bits = '';
        foreach (str_split(random_bytes(20)) as $byte) {
            $bits .= str_pad(decbin(ord($byte)), 8, '0', STR_PAD_LEFT);
        }

        return implode('', array_map(fn (string $five) => self::BASE32[(int) bindec($five)], str_split($bits, 5)));
    }

    /** The otpauth:// address a QR code carries for the app. */
    public function uri(string $secret, string $account, string $issuer): string
    {
        return 'otpauth://totp/'.rawurlencode($issuer.':'.$account).'?'.http_build_query([
            'secret' => $secret,
            'issuer' => $issuer,
            'digits' => self::DIGITS,
            'period' => self::PERIOD,
        ], '', '&', PHP_QUERY_RFC3986);
    }

    /**
     * The time step the code belongs to, or null if it is not valid now. One
     * step either side is accepted, for a phone clock a little off.
     */
    public function verify(string $secret, string $code, ?int $now = null): ?int
    {
        $code = preg_replace('/\s+/', '', $code) ?? '';
        if (! preg_match('/^\d{'.self::DIGITS.'}$/', $code)) {
            return null;
        }
        $step = intdiv($now ?? CarbonImmutable::now()->getTimestamp(), self::PERIOD);
        foreach ([$step, $step - 1, $step + 1] as $candidate) {
            if (hash_equals($this->at($secret, $candidate), $code)) {
                return $candidate;
            }
        }

        return null;
    }

    /** The code for one time step. */
    public function at(string $secret, int $step): string
    {
        $hash = hash_hmac('sha1', pack('N2', 0, $step), $this->decode($secret), true);
        $offset = ord($hash[19]) & 0x0F;
        $value = ((ord($hash[$offset]) & 0x7F) << 24) | (ord($hash[$offset + 1]) << 16)
            | (ord($hash[$offset + 2]) << 8) | ord($hash[$offset + 3]);

        return str_pad((string) ($value % 10 ** self::DIGITS), self::DIGITS, '0', STR_PAD_LEFT);
    }

    private function decode(string $secret): string
    {
        $bits = '';
        foreach (str_split(strtoupper(rtrim($secret, '='))) as $char) {
            $bits .= str_pad(decbin((int) strpos(self::BASE32, $char)), 5, '0', STR_PAD_LEFT);
        }

        return implode('', array_map(fn (string $eight) => chr((int) bindec($eight)), str_split(substr($bits, 0, intdiv(strlen($bits), 8) * 8), 8)));
    }
}
