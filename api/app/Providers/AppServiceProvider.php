<?php

namespace App\Providers;

use App\Enums\Role;
use App\Models\User;
use App\Support\Attendance\AttendanceCache;
use App\Support\Demo\DemoCopies;
use App\Support\Demo\DemoMode;
use App\Support\Mail\MailMarkdown;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use App\Support\Push\PushClient;
use App\Support\Push\PushQueue;
use App\Support\Schedule\PastTimes;
use App\Support\Security\ReadLimit;
use App\Support\System\DatabaseStatus;
use App\Support\System\Installation;
use App\Support\System\Installer;
use GuzzleHttp\Client;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Validation\UncompromisedVerifier;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Http\Request;
use Illuminate\Mail\Markdown;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\NotPwnedVerifier;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        if (DemoMode::enabled()) {
            DemoCopies::readMaster();
        }
        // Knows which copy the request opened.
        $this->app->singleton(DemoCopies::class);
        // Asked several times in a request, and looked up once.
        $this->app->scoped(DatabaseStatus::class);
        $this->app->bind(Installer::class, fn ($app) => new Installer($app->environmentFilePath()));
        // One outbox per request, so its emails are sent once after the response.
        $this->app->singleton(Outbox::class);
        $this->app->singleton(PushQueue::class);
        // The browsers' own services: a slow one must not hold the rest, and none sends us anywhere else.
        $this->app->bind(PushClient::HTTP, fn () => new Client(['timeout' => 10, 'connect_timeout' => 5, 'allow_redirects' => false, 'http_errors' => false]));
        // Read once per request, for the lists of classes of a past term.
        $this->app->scoped(PastTimes::class);
        // A hosting that blocks outgoing calls must not keep a password form waiting 30 seconds.
        $this->app->singleton(UncompromisedVerifier::class, fn ($app) => new NotPwnedVerifier($app[HttpFactory::class], 5));

        if (! Installation::isInstalled()) {
            $this->useInstallDefaults();
        }

        // The plain text version of emails, without Markdown's escapes.
        $this->app->extend(Markdown::class, fn (Markdown $markdown, $app) => new MailMarkdown($app->make('view'), $app->make('config')->get('mail.markdown') ?? []));

        // Only when an email is about to be sent: most requests send none.
        $this->app->afterResolving('mail.manager', fn () => SchoolMail::apply());
    }

    public function boot(): void
    {
        AttendanceCache::watch();

        // {student} in an address is a student: not a teacher's id, nor someone whose data was deleted.
        foreach (Role::cases() as $role) {
            Route::bind($role->value, fn (string $id) => User::query()->where('role', $role)->whereNull('erased_at')->findOrFail($id));
        }

        // Every password a person chooses (install wizard, reset, invitation,
        // profile) must pass these rules. The Angular forms show the same list.
        Password::defaults(function () {
            $rule = Password::min(8)->max(128)->mixedCase()->numbers()->symbols();

            // Not one of the passwords already published from data leaks, which
            // attackers try first. Only the first 5 characters of the password's
            // SHA-1 leave the server (haveibeenpwned.com range search); if the
            // service cannot be reached the password is accepted.
            return config('dance.leaked_password_check') ? $rule->uncompromised() : $rule;
        });

        // Changes by a signed-in person: plenty for real use, too few for a
        // script filling the database.
        RateLimiter::for('writes', fn (Request $request) => $request->isMethodSafe()
            ? Limit::none()
            // Fewer in the public demo, where each visitor's copy counts its own.
            : Limit::perMinute(DemoMode::enabled() ? 30 : 120)->by('writes|'.($request->user()?->getAuthIdentifier() ?? $request->ip())));

        RateLimiter::for('reads', fn (Request $request) => ReadLimit::for($request));

        // The pieces of a recap video: 200 MB of the smallest ones in a minute.
        RateLimiter::for('recap-pieces', fn (Request $request) => Limit::perMinute(1000)->by('recap-pieces|'.$request->user()?->getAuthIdentifier()));

        // Password emails point at the Angular page, not at a Laravel view.
        ResetPassword::createUrlUsing(function (User $user, string $token) {
            return rtrim(config('app.url'), '/').'/reset-password?'.http_build_query([
                'token' => $token,
                'email' => $user->getEmailForPasswordReset(),
            ]);
        });
    }

    /**
     * Before installation there is no .env and no database yet. Keep sessions
     * and cache in memory and use a throwaway key, so the wizard can run.
     */
    private function useInstallDefaults(): void
    {
        config([
            'session.driver' => 'array',
            'cache.default' => 'array',
            'app.key' => config('app.key') ?: 'base64:'.base64_encode(random_bytes(32)),
        ]);
    }
}
