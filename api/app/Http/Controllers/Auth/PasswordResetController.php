<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Push\PushDevices;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactorAttempts;
use App\Support\System\AnswerFirst;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

class PasswordResetController extends Controller
{
    /** Asking for a link always takes this long (a second), far more than writing one does. */
    private const LINK_MICROSECONDS = 1_000_000;

    /**
     * Sends the reset link. Always answers the same way and after the same
     * time, whether the email is registered, was asked for a moment ago or
     * the mail is not set up, so the form cannot be used to find out who
     * studies at the school. The email goes through the outbox, so the hourly
     * limit applies.
     */
    public function sendLink(Request $request): JsonResponse
    {
        $request->validate(['email' => ['required', 'email']]);
        $email = $request->string('email')->toString();

        (new Timebox)->call(function () use ($email) {
            // A few a day per address, so nobody can fill an inbox or the hourly limit.
            $daily = 'reset-link:'.sha1(Str::lower($email));
            if (RateLimiter::tooManyAttempts($daily, 5)) {
                return;
            }
            $status = Password::sendResetLink(['email' => $email, 'active' => true]);
            if ($status === Password::RESET_LINK_SENT) {
                RateLimiter::hit($daily, 86400);
            } elseif ($status !== Password::INVALID_USER) {
                Log::info('Password reset link not sent', ['status' => $status]);
            }
        }, self::LINK_MICROSECONDS);

        $answer = response()->json(['message' => __('passwords.sent')]);
        // The email itself leaves after the answer: nobody waits for it, so it cannot be timed either.
        AnswerFirst::for($answer);

        return $answer;
    }

    public function reset(Request $request): JsonResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'confirmed', PasswordRule::defaults()],
            'invite' => ['sometimes', 'boolean'],
        ]);

        // Invitation links use their own token table with a longer expiry.
        $broker = Password::broker($request->boolean('invite') ? 'invites' : 'users');

        $status = $broker->reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => $password,
                    'remember_token' => Str::random(60),
                    'invited_at' => null,
                ]);
                // A reset often follows a suspected break-in: old links stop too.
                $user->forgetCalendarLink();
                PushDevices::forget($user);
                $user->save();
                app(TwoFactorAttempts::class)->clear($user);
                // Either link (reset or invitation) works once, whichever is used.
                Password::broker('users')->deleteToken($user);
                Password::broker('invites')->deleteToken($user);

                event(new PasswordReset($user));
                Audit::record('password_reset', $user);
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            // An unknown email gets the same answer as a wrong token, so this
            // form cannot be used to find out which emails are registered.
            $message = $status === Password::INVALID_USER ? Password::INVALID_TOKEN : $status;

            throw ValidationException::withMessages(['email' => __($message)]);
        }

        return response()->json(['message' => __($status)]);
    }
}
