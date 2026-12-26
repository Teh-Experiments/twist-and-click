<?php

namespace App\Support\Security;

use App\Mail\TwoFactorBlocked;
use App\Models\User;
use App\Support\Mail\Outbox;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Wrong codes in the second step of logging in, counted per account from any
 * address. Whoever gets that far knows the password, so without a limit a
 * script would only need time to guess the 6 digits. The owner is told by
 * email the moment the limit is reached, as someone else may know their
 * password. Setting a new one lifts the block.
 */
class TwoFactorAttempts
{
    /** Wrong codes allowed => in how many seconds. */
    private const LIMITS = ['quarter' => [5, 900], 'day' => [20, 86400]];

    public function __construct(private readonly Outbox $outbox) {}

    /** Seconds until this account may try again, or null when it may now. */
    public function blockedFor(User $user): ?int
    {
        $wait = null;
        foreach (self::LIMITS as $name => [$max]) {
            $key = $this->key($user, $name);
            if (RateLimiter::tooManyAttempts($key, $max)) {
                $wait = max($wait ?? 1, RateLimiter::availableIn($key));
            }
        }

        return $wait;
    }

    public function wrong(User $user): void
    {
        foreach (self::LIMITS as $name => [, $seconds]) {
            RateLimiter::hit($this->key($user, $name), $seconds);
        }
        // Once a day is enough to act on it.
        if ($this->blockedFor($user) !== null && RateLimiter::attempt($this->key($user, 'told'), 1, fn () => true, 86400)) {
            $this->outbox->add($user, new TwoFactorBlocked(request()->ip()), 'security');
        }
    }

    /** After a right code or a new password. */
    public function clear(User $user): void
    {
        foreach ([...array_keys(self::LIMITS), 'told'] as $name) {
            RateLimiter::clear($this->key($user, $name));
        }
    }

    private function key(User $user, string $name): string
    {
        return "two-factor-login|{$name}|{$user->id}";
    }
}
