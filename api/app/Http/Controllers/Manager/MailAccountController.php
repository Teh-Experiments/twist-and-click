<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Mail\TestEmail;
use App\Models\Setting;
use App\Rules\PersonRules;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use App\Support\Mail\SendingLimits;
use App\Support\Security\Audit;
use App\Support\System\SystemInfo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

/** Settings > Email: the school's email account, and trying it. */
class MailAccountController extends Controller
{
    /** Saves the school's email account. An empty server goes back to api/.env. */
    public function update(Request $request, SystemInfo $info): JsonResponse
    {
        $data = $request->validate([
            'mail_host' => ['nullable', 'string', 'max:255'],
            'mail_port' => ['nullable', 'required_with:mail_host', 'integer', 'between:1,65535'],
            'mail_username' => ['nullable', 'string', 'max:255'],
            'mail_password' => ['nullable', 'string', 'max:255'],
            'mail_from_address' => ['nullable', 'email', 'max:255'],
            'mail_from_name' => ['nullable', 'string', 'max:120'],
            // Most shared hosting allows 100 to 500 emails an hour.
            'mail_hourly_limit' => ['sometimes', 'integer', 'between:10,5000'],
            // For providers that count by day; empty for none.
            'mail_daily_limit' => ['sometimes', 'nullable', 'integer', 'between:20,50000'],
            // The school's mailbox is worth more than the app: a borrowed session is not enough.
            'current_password' => PersonRules::ownPassword(),
        ]);
        $limits = Arr::only($data, ['mail_daily_limit', 'mail_hourly_limit']);
        unset($data['mail_hourly_limit'], $data['mail_daily_limit'], $data['current_password']);
        $settings = Setting::current();

        if (blank($data['mail_host'] ?? null)) {
            $data = array_fill_keys([
                'mail_host', 'mail_port', 'mail_username', 'mail_password', 'mail_from_address', 'mail_from_name',
            ], null);
        } elseif (blank($data['mail_username'] ?? null)) {
            // A server without a login (a local one, or the hosting's own): no password to keep either.
            $data['mail_password'] = null;
        } elseif (blank($data['mail_password'] ?? null)) {
            // The saved password only ever goes to the server and user it was typed for:
            // otherwise changing the server would send it to whoever runs the new one.
            $sameAccount = $data['mail_host'] === $settings->mail_host
                && $data['mail_username'] === $settings->mail_username;
            if (! $sameAccount && filled($settings->mail_password)) {
                throw ValidationException::withMessages(['mail_password' => __('system.mail_password_again')]);
            }
            // Left empty: keep the saved password.
            unset($data['mail_password']);
        }

        $data += $limits;
        if ((clone $settings)->fill($data)->isDirty(['mail_host', 'mail_port', 'mail_username', 'mail_password', 'mail_from_address'])) {
            // Before touching the settings, which the whole request shares: the warning
            // goes out through the account managers trust now, not through the new one.
            Audit::record('mail_changed', detail: $data['mail_host'] ?? null);
            // Another account has not been tested yet.
            $settings->mail_tested_at = null;
            // Nor has it reached any limit.
            app(SendingLimits::class)->resume();
        }
        $settings->fill($data)->save();

        return response()->json($info->present());
    }

    /** Sends one to the manager who asks, right now, to see that the account works. */
    public function test(Request $request, Outbox $outbox): JsonResponse
    {
        $to = $request->user()->email;

        // Use the account as it is saved now.
        SchoolMail::apply();
        app('mail.manager')->forgetMailers();

        try {
            Mail::to($to)->send(new TestEmail);
        } catch (Throwable $e) {
            report($e);

            throw ValidationException::withMessages([
                'mail' => __('system.test_email_failed', ['error' => self::mailError($e)]),
            ]);
        }

        Setting::current()->update(['mail_tested_at' => now()]);
        $outbox->sentAlone($request->user(), new TestEmail, 'test');

        return response()->json(['sent_to' => $to]);
    }

    /**
     * What the mail server said, enough to fix a typo, without the
     * conversation itself: the answer of an unknown server is not shown.
     */
    private static function mailError(Throwable $e): string
    {
        $message = $e->getMessage();

        return match (true) {
            str_contains($message, 'Connection could not be established'), str_contains($message, 'Unable to connect') => __('system.mail_error_connect'),
            str_contains($message, 'authenticate') || str_contains($message, 'Authentication') => __('system.mail_error_login'),
            str_contains($message, 'TLS') || str_contains($message, 'SSL') || str_contains($message, 'certificate') => __('system.mail_error_tls'),
            default => __('system.mail_error_other'),
        };
    }
}
