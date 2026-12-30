<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Mail\TestEmail;
use App\Models\Setting;
use App\Support\Attendance\SpotAlerts;
use App\Support\Demo\DemoMode;
use App\Support\Demo\DemoSchool;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use App\Support\Mail\SendingLimits;
use App\Support\Security\Audit;
use App\Support\System\DatabaseBackup;
use App\Support\System\DatabaseStatus;
use App\Support\System\HttpsRule;
use App\Support\System\UpdateCheck;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * The "System" card in Settings: version, database update after uploading a
 * new version, a test email and removing the demo data.
 *
 * These routes stay open while an update is pending, so a manager can run it.
 */
class SystemController extends Controller
{
    public function show(Request $request, DatabaseStatus $status, DemoSchool $demo, HttpsRule $https, UpdateCheck $updates): JsonResponse
    {
        SchoolMail::apply();
        $mailer = (string) config('mail.default');
        $settings = Setting::current();

        return response()->json([
            'version' => config('dance.version'),
            'updates' => [
                // Whether this install can check (a release with an update address) and the school allows it.
                'available' => filled(config('dance.update_url')),
                'enabled' => (bool) $settings->update_check,
                'newer' => $updates->newer(),
            ],
            // The "Source code" link, and the school's own address when it changed the code.
            'source' => ['url' => $settings->sourceUrl(), 'own' => $settings->source_url],
            // Server details are not shown to demo visitors.
            'php' => DemoMode::enabled() ? null : PHP_VERSION,
            'database' => [
                'driver' => DB::connection()->getDriverName(),
                'version' => DemoMode::enabled() ? null : $status->version(),
                'pending_migrations' => $status->pendingMigrations(),
            ],
            'mail' => [
                'mailer' => $mailer,
                'configured' => SchoolMail::configured(),
                /** @var string|null */
                'from' => config('mail.from.address'),
                'source' => SchoolMail::source(),
                // The account saved in Settings; the password is never sent back.
                'account' => [
                    'mail_host' => $settings->mail_host,
                    'mail_port' => $settings->mail_port,
                    'mail_username' => $settings->mail_username,
                    'mail_from_address' => $settings->mail_from_address,
                    'mail_from_name' => $settings->mail_from_name,
                    'mail_hourly_limit' => $settings->mail_hourly_limit,
                    'mail_daily_limit' => $settings->mail_daily_limit,
                    'has_password' => filled($settings->mail_password),
                ],
            ],
            'demo_data' => $demo->isLoaded(),
            // The school's own students who lose their enrolments when the example goes.
            'demo_own_students' => $demo->ownStudents(),
            'https' => [
                'enabled' => (bool) $settings->force_https,
                // Apache install from the release zip: the app can write its .htaccess.
                'available' => $https->writable(),
                'secure' => $request->isSecure(),
            ],
            // When the hosting's scheduled task (cron) last ran; null if never.
            'cron' => ['last_run' => ($t = Cache::get(SpotAlerts::CRON_SEEN)) ? CarbonImmutable::createFromTimestamp($t)->toIso8601ZuluString() : null],
        ]);
    }

    /** Applies the new version's database changes, after saving a copy of the database. */
    public function update(DatabaseStatus $status, DatabaseBackup $backups): JsonResponse
    {
        // Two managers, or two clicks: the second is told that it is running already.
        $lock = Cache::lock('system:update', 600);
        abort_unless($lock->get(), 409, __('system.update_running'));
        try {
            return $this->runUpdate($status, $backups);
        } finally {
            $lock->release();
        }
    }

    private function runUpdate(DatabaseStatus $status, DatabaseBackup $backups): JsonResponse
    {
        try {
            // Without zlib no copy can be written: update anyway rather than never.
            $backup = $status->updateRequired() && DatabaseBackup::available() ? $backups->create('update') : null;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('system.backup_failed', ['error' => $e->getMessage()])], 500);
        }

        try {
            $applied = $status->update();
            Audit::record('update', detail: (string) config('dance.version'));
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('system.update_failed', ['error' => $e->getMessage()])], 500);
        }

        return response()->json(['applied' => $applied, 'backup' => $backup]);
    }

    /** Saves the school's email account. An empty server goes back to api/.env. */
    public function updateMail(Request $request): JsonResponse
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
            'current_password' => ['bail', 'required', 'string', 'current_password'],
        ]);
        $limits = Arr::only($data, ['mail_daily_limit', ...(isset($data['mail_hourly_limit']) ? ['mail_hourly_limit'] : [])]);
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

        return $this->show($request, app(DatabaseStatus::class), app(DemoSchool::class), app(HttpsRule::class), app(UpdateCheck::class));
    }

    /**
     * Turns the daily "new version" check on or off.
     *
     * @response array{enabled: bool}
     */
    public function updateCheck(Request $request, UpdateCheck $updates): JsonResponse
    {
        $on = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        Setting::current()->update(['update_check' => $on]);
        $updates->forget();

        return response()->json(['enabled' => $on]);
    }

    /** Saves where the school publishes its changed code. Empty goes back to this version's address. */
    public function updateSource(Request $request): JsonResponse
    {
        $data = $request->validate(['source_url' => ['present', 'nullable', 'string', 'max:255', 'url:http,https']]);
        $settings = Setting::current();
        $settings->update($data);

        return response()->json(['url' => $settings->sourceUrl(), 'own' => $settings->source_url]);
    }

    public function testEmail(Request $request, Outbox $outbox): JsonResponse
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

    public function destroyDemoData(Request $request, DemoSchool $demo): JsonResponse
    {
        $request->validate(['current_password' => ['bail', 'required', 'string', 'current_password']]);
        $demo->remove();

        return response()->json(null, 204);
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
