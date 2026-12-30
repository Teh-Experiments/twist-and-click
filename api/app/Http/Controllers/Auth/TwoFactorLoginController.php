<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactor;
use App\Support\Security\TwoFactorAttempts;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

/** The second step of logging in: the code from the authenticator app. */
class TwoFactorLoginController extends Controller
{
    /** Session key holding who typed the right password, until when. */
    public const PENDING = 'two_factor_login';

    public function store(Request $request, TwoFactor $twoFactor, TwoFactorAttempts $attempts): JsonResponse
    {
        $code = $request->validate(['code' => ['required', 'string', 'max:20']])['code'];
        /** @var array{id: int, remember: bool, until: int}|null $pending */
        $pending = $request->session()->get(self::PENDING);
        $user = $pending && $pending['until'] >= now()->getTimestamp()
            ? User::query()->where('active', true)->find($pending['id'])
            : null;
        // Without a second step any more (a manager reset it meanwhile), no code can be right.
        if ($user === null || ! TwoFactor::enabled($user)) {
            $request->session()->forget(self::PENDING);
            throw ValidationException::withMessages(['code' => __('auth.two_factor_expired')]);
        }

        // One code at a time per account, so many sent at once cannot slip past the limit together.
        try {
            Cache::lock('two-factor-login|'.$user->id, 10)->block(5, function () use ($request, $user, $code, $twoFactor, $attempts) {
                // Before looking at the code: once blocked, not even the right one gets in.
                $this->ensureNotBlocked($request, $user, $attempts);
                if (! $twoFactor->check($user, $code)) {
                    Audit::record('two_factor_failed', $user);
                    $attempts->wrong($user);
                    $this->ensureNotBlocked($request, $user, $attempts);
                    throw ValidationException::withMessages(['code' => __('auth.two_factor_wrong')]);
                }
            });
        } catch (LockTimeoutException) {
            throw ValidationException::withMessages(['code' => __('auth.throttle', ['seconds' => 10])]);
        }

        $attempts->clear($user);
        $request->session()->forget(self::PENDING);
        Auth::login($user, $pending['remember']);
        $request->session()->regenerate();
        Audit::record('login', $user, 'two_factor');

        return response()->json(['user' => new UserResource($user)]);
    }

    private function ensureNotBlocked(Request $request, User $user, TwoFactorAttempts $attempts): void
    {
        $wait = $attempts->blockedFor($user);
        if ($wait !== null) {
            $request->session()->forget(self::PENDING);
            throw ValidationException::withMessages(['code' => __('auth.two_factor_blocked', ['minutes' => (int) ceil($wait / 60)])]);
        }
    }
}
