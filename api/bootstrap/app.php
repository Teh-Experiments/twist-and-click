<?php

use App\Http\Middleware\BlockInDemo;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\EnsureDatabaseUpToDate;
use App\Http\Middleware\EnsureInstalled;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\EnsureTwoStep;
use App\Http\Middleware\OpenDemoCopy;
use App\Http\Middleware\RequireHttps;
use App\Http\Middleware\RunDueTasks;
use App\Http\Middleware\SecureCookies;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\StripNullBytes;
use App\Http\Middleware\TrustProxies;
use App\Support\System\ErrorTexts;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\TrustProxies as BaseTrustProxies;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'role' => EnsureRole::class,
            'two-step' => EnsureTwoStep::class,
            'installed' => EnsureInstalled::class,
            'up-to-date' => EnsureDatabaseUpToDate::class,
            'not-demo' => BlockInDemo::class,
        ]);
        $middleware->prependToGroup('web', SecureCookies::class);
        $middleware->appendToGroup('web', [OpenDemoCopy::class, SetLocale::class, EnsureActiveUser::class, RunDueTasks::class]);
        // Its cookie is encrypted, and the session is inside the copy.
        $middleware->appendToPriorityList(after: EncryptCookies::class, append: OpenDemoCopy::class);
        // Logged out before "auth" checks, so a deactivated account gets a 401.
        $middleware->prependToPriorityList(before: AuthenticatesRequests::class, prepend: EnsureActiveUser::class);
        // Whose page it is comes before looking up {student}: a "not found" says nothing to who may not ask.
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: EnsureRole::class);
        // A password change or reset logs the account out everywhere else.
        $middleware->authenticateSessions();
        $middleware->append([SecurityHeaders::class, RequireHttps::class]);
        $middleware->append(StripNullBytes::class);
        // Passwords are kept exactly as typed (Laravel already skips "password").
        $middleware->trimStrings(except: ['manager_password', 'db.password', 'mail_password']);
        // API calls get a 401 instead of a redirect to a login page.
        $middleware->redirectGuestsTo(fn () => null);
        // Which forwarded headers to believe: see App\Http\Middleware\TrustProxies.
        $middleware->replace(BaseTrustProxies::class, TrustProxies::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        // The same thing saved twice at the same moment: the second finds it there.
        $exceptions->render(fn (UniqueConstraintViolationException $e) => response()->json(['message' => __('errors.already_there')], 422));
        $exceptions->respond(fn (Response $response, Throwable $e, Request $request) => ErrorTexts::translate($response, $request));
    })->create();
