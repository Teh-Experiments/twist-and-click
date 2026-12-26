<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Mail\EmailChanged;
use App\Models\User;
use App\Rules\EmailWithDomain;
use App\Rules\PlainName;
use App\Support\Demo\DemoMode;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use App\Support\Push\PushDevices;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactorAttempts;
use App\Support\System\Languages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Throwable;

/** The logged-in user's own details and password. */
class ProfileController extends Controller
{
    /** Other addresses a person may try in a day, each of which tells whether it is taken. */
    private const EMAIL_CHANGES = 5;

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            // What is not sent stays as it is: the menu sends only the language.
            'name' => ['filled', 'string', 'max:120', new PlainName],
            'email' => ['bail', 'filled', 'email', 'max:255', new EmailWithDomain($user->email)],
            'locale' => ['nullable', Rule::in(Languages::ALL)],
        ]);

        $oldEmail = $user->email;
        $data = DemoMode::keepAddress($user, $data);
        if (isset($data['email']) && mb_strtolower($data['email']) !== mb_strtolower($oldEmail)) {
            // A borrowed session must not be able to move the account to another mailbox.
            $request->validate(['current_password' => ['bail', 'required', 'string', 'current_password']]);
            $this->ensureFree($data['email'], $user);
        }
        $user->update($data);

        // Not for a capital letter: it is the same mailbox.
        if (mb_strtolower($oldEmail) !== mb_strtolower($user->email)) {
            Audit::record('email_changed', $user, EmailChanged::mask($oldEmail).' → '.EmailChanged::mask($user->email));
            $this->tellOldAddress($oldEmail, $user);
        }

        return response()->json(['user' => new UserResource($user)]);
    }

    /**
     * The answer says whether someone at the school uses that address, so it
     * comes after the password and only a few times a day.
     */
    private function ensureFree(string $email, User $user): void
    {
        $message = match (true) {
            ! RateLimiter::attempt('email-change|'.$user->id, self::EMAIL_CHANGES, fn () => true, 86400) => __('auth.email_changes'),
            User::query()->whereRaw('lower(email) = ?', [mb_strtolower($email)])->whereKeyNot($user->id)->exists() => __('validation.unique', ['attribute' => __('validation.attributes.email')]),
            default => null,
        };
        if ($message !== null) {
            throw ValidationException::withMessages(['email' => $message]);
        }
    }

    /** A notice to the address the account had: the owner learns of a change they did not make. */
    private function tellOldAddress(string $oldEmail, User $user): void
    {
        if (! SchoolMail::hasServer()) {
            return;
        }
        try {
            $notice = new EmailChanged($user->email);
            Mail::to($oldEmail)->locale(SchoolMail::localeOf($user))->send($notice);
            app(Outbox::class)->sentAlone($user, $notice, 'security');
        } catch (Throwable $e) {
            // The change is saved; a missing notice must not undo it.
            report($e);
        }
    }

    public function updatePassword(Request $request, TwoFactorAttempts $twoFactor): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['bail', 'required', 'string', 'current_password'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);

        $user = $request->user();
        $user->password = $data['password'];
        // Changed because someone may know it: the calendar link they could have copied stops too.
        $user->forgetCalendarLink();
        // So do the notifications of other devices; the web app turns this one's on again.
        PushDevices::forget($user);
        $user->save();
        $twoFactor->clear($user);
        Audit::record('password_changed');

        // Keep this browser logged in, log out every other device.
        $request->session()->regenerate();

        return response()->json(null, 204);
    }
}
