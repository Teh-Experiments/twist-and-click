<?php

namespace App\Support\Security;

use App\Enums\Role;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoMode;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
 * Two-step login: after the password, a code from an authenticator app (or
 * one of the recovery codes kept for a lost phone). Suggested to managers, who
 * can see and copy the whole school's data; students and teachers can turn it
 * on once the school allows it. It is never compulsory, and whoever has it on
 * keeps it, and is asked for the code, if the school stops allowing it.
 */
class TwoFactor
{
    private const RECOVERY_CODES = 8;

    public function __construct(private readonly Totp $totp) {}

    public static function enabled(User $user): bool
    {
        return $user->two_factor_confirmed_at !== null && filled($user->two_factor_secret);
    }

    /** Whether they can turn it on: managers always, the rest as the school chose in its rules. */
    public static function allowed(User $user): bool
    {
        return match ($user->role) {
            Role::Manager => true,
            Role::Teacher => (bool) Setting::loaded()?->two_factor_teachers,
            Role::Student => (bool) Setting::loaded()?->two_factor_students,
        };
    }

    /** The school asks it of its managers (Settings > School rules): they cannot turn it off. */
    public static function required(User $user): bool
    {
        return $user->role === Role::Manager && (bool) Setting::loaded()?->two_factor_managers && ! DemoMode::enabled();
    }

    /** Asked of them and not on yet: the app opens only their profile, to turn it on. */
    public static function missing(User $user): bool
    {
        return self::required($user) && ! self::enabled($user);
    }

    /**
     * Starts setting it up: a new secret, not used for login until confirmed.
     *
     * @return array{secret: string, uri: string}
     */
    public function start(User $user): array
    {
        $secret = $this->totp->secret();
        $user->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();
        $school = Setting::schoolName();

        return ['secret' => $secret, 'uri' => $this->totp->uri($secret, $user->email, $school)];
    }

    /**
     * Finishes setting it up with a first code from the app, so a mistyped
     * secret cannot lock anyone out. Returns the recovery codes, shown once.
     *
     * @return list<string>|null null when the code is wrong
     */
    public function confirm(User $user, string $code): ?array
    {
        if (self::enabled($user) || blank($user->two_factor_secret) || ! $this->useTotp($user, $code)) {
            return null;
        }
        $codes = $this->newRecoveryCodes();
        $user->forceFill([
            'two_factor_recovery_codes' => array_map(fn (string $c) => hash('sha256', $c), $codes),
            'two_factor_confirmed_at' => now(),
        ])->save();

        return $codes;
    }

    public function disable(User $user): void
    {
        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();
    }

    /** A code at login: from the app, or a recovery code (used up). */
    public function check(User $user, string $code): bool
    {
        if (! self::enabled($user)) {
            return false;
        }

        return $this->useTotp($user, $code) || $this->useRecoveryCode($user, $code);
    }

    /** Each code works once: someone looking over a shoulder cannot reuse it. */
    private function useTotp(User $user, string $code): bool
    {
        $step = $this->totp->verify((string) $user->two_factor_secret, $code);
        $key = 'two-factor-step:'.$user->id;
        if ($step === null || $step <= (int) Cache::get($key, PHP_INT_MIN)) {
            return false;
        }
        Cache::put($key, $step, now()->addMinutes(5));

        return true;
    }

    private function useRecoveryCode(User $user, string $code): bool
    {
        // As they are written, "ABCDE-FGHIJ", however it was typed: without the dash, with spaces.
        $letters = strtoupper(preg_replace('/[^a-z0-9]/i', '', $code) ?? '');
        $hash = hash('sha256', substr($letters, 0, 5).'-'.substr($letters, 5));
        /** @var list<string> $codes */
        $codes = $user->two_factor_recovery_codes ?? [];
        $left = array_values(array_filter($codes, fn (string $c) => ! hash_equals($c, $hash)));
        if (count($left) === count($codes)) {
            return false;
        }
        $user->forceFill(['two_factor_recovery_codes' => $left])->save();

        return true;
    }

    /** @return list<string> */
    private function newRecoveryCodes(): array
    {
        return array_map(
            fn () => strtoupper(Str::random(5).'-'.Str::random(5)),
            range(1, self::RECOVERY_CODES),
        );
    }
}
