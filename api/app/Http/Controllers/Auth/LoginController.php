<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\PushDevice;
use App\Models\User;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactor;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
use Illuminate\Validation\ValidationException;

class LoginController extends Controller
{
    /** Wrong passwords for one account from one address, per minute. */
    private const MAX_ATTEMPTS = 5;

    /**
     * Wrong passwords for one account from anywhere, per quarter hour: a
     * script spread over many addresses gets about 80 guesses a hour, not
     * thousands, and the owner is only kept out for a few minutes.
     */
    private const MAX_ACCOUNT_ATTEMPTS = 20;

    private const ACCOUNT_DECAY_SECONDS = 900;

    public function store(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
            'remember' => ['boolean'],
        ]);

        $throttleKey = Str::lower($credentials['email']).'|'.$request->ip();
        $accountKey = 'login-account|'.Str::lower($credentials['email']);
        // One password at a time per account, so many sent at once cannot slip past the limits together.
        try {
            /** @var User $user */
            $user = Cache::lock('login|'.sha1($accountKey), 15)->block(8, fn () => $this->check($credentials, $throttleKey, $accountKey));
        } catch (LockTimeoutException) {
            throw ValidationException::withMessages(['email' => __('auth.throttle', ['seconds' => 10])]);
        }

        RateLimiter::clear($throttleKey);
        RateLimiter::clear($accountKey);

        if (TwoFactor::enabled($user)) {
            // The password was right; the code from the app comes next (TwoFactorLoginController).
            $request->session()->regenerate();
            $request->session()->put(TwoFactorLoginController::PENDING, [
                'id' => $user->id,
                'remember' => $request->boolean('remember'),
                'until' => now()->addMinutes(5)->getTimestamp(),
            ]);

            return response()->json(['two_factor' => true]);
        }

        Auth::login($user, $request->boolean('remember'));
        $request->session()->regenerate();
        Audit::record('login', $user);

        return response()->json(['user' => new UserResource($user)]);
    }

    /**
     * Whose password it is. Refuses when the limits are reached or the password is wrong, and counts a wrong one.
     *
     * @param  array<string, mixed>  $credentials  what the form sent, checked already
     */
    private function check(array $credentials, string $throttleKey, string $accountKey): User
    {
        foreach ([$throttleKey => self::MAX_ATTEMPTS, $accountKey => self::MAX_ACCOUNT_ATTEMPTS] as $key => $max) {
            if (RateLimiter::tooManyAttempts($key, $max)) {
                throw ValidationException::withMessages([
                    'email' => __('auth.throttle', ['seconds' => RateLimiter::availableIn($key)]),
                ]);
            }
        }

        $attempt = [
            'email' => $credentials['email'],
            'password' => $credentials['password'],
            'active' => true,
        ];

        // As long for an unknown email as for a known one, so timing tells nothing:
        // one password is checked either way (the slow part of a login), and a wrong one never answers sooner.
        $provider = Auth::getProvider();
        $user = $provider->retrieveByCredentials($attempt);
        $valid = (new Timebox)->call(function (Timebox $box) use ($provider, $user, $attempt) {
            if ($user === null) {
                // Nobody with that email, or deactivated.
                Hash::check($attempt['password'], self::anyHash());

                return false;
            }
            $valid = $provider->validateCredentials($user, $attempt);
            if ($valid) {
                $box->returnEarly();
            }

            return $valid;
        }, 200_000);
        if ($user instanceof User && $valid) {
            return $user;
        }
        RateLimiter::hit($throttleKey);
        RateLimiter::hit($accountKey, self::ACCOUNT_DECAY_SECONDS);
        // Only for real accounts: typed addresses of strangers are not kept.
        $known = User::query()->where('email', $credentials['email'])->first();
        if ($known !== null) {
            Audit::record('login_failed', $known);
        }

        throw ValidationException::withMessages(['email' => __('auth.failed')]);
    }

    /** The hash of a password nobody has, as costly to check as a real one. */
    private static function anyHash(): string
    {
        return Cache::rememberForever('login:any-hash', fn () => Hash::make(Str::random(40)));
    }

    public function destroy(Request $request): Response
    {
        // Whoever uses this browser next must not see their notifications.
        $device = $request->validate(['device' => ['nullable', 'integer']])['device'] ?? null;
        if ($device !== null) {
            PushDevice::query()->where('user_id', $request->user()?->id)->whereKey($device)->delete();
        }
        // Only this browser: the others where they asked to stay logged in do.
        Auth::guard('web')->logoutCurrentDevice();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }
}
