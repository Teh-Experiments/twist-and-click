<?php

use App\Http\Controllers\Auth\DemoLoginController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\TwoFactorLoginController;
use App\Http\Controllers\CalendarFeedController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\InstallController;
use App\Http\Controllers\NoticeController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PushController;
use App\Http\Controllers\RecapController;
use App\Http\Controllers\RecapUploadController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\SkinFontController;
use App\Http\Controllers\TwoFactorController;
use App\Http\Middleware\NoteShownLanguage;
use Illuminate\Support\Facades\Route;

/*
| Every route here is served under /api and uses the "web" middleware group:
| the Angular app lives on the same domain, so a session cookie is all the
| authentication it needs.
|
| Each "throttle:max,minutes,name" keeps its own count. Without the name, every
| limit shares one count per user (or per address for guests): loading pages
| would use up the login limit, or a manager's test email.
*/

// A student's or teacher's calendar link, fetched by calendar apps without a login, so
// outside the "web" group (no session cookie for each refresh).
Route::get('calendar/{token}.ics', [CalendarFeedController::class, 'feed'])
    ->middleware(['installed', 'up-to-date', 'throttle:60,1,calendar-feed'])
    ->where('token', '[A-Za-z0-9]+');

// The school logo on the login page: no session either, so bots and
// scanners fetching it leave no session rows behind.
Route::get('school/logo', [SessionController::class, 'logo'])->middleware(['installed', 'throttle:120,1,logo']);

// The app on a phone's home screen, asked for by the browser on every first page, the install wizard too.
Route::get('school/manifest', [SessionController::class, 'manifest'])->middleware('throttle:120,1,manifest');

// The fonts of the school's skin, for the login page too.
Route::get('skins/{id}/{file}', SkinFontController::class)->middleware(['installed', 'throttle:240,1,skin-fonts']);

Route::middleware('web')->group(function () {
    Route::get('session', [SessionController::class, 'show'])->middleware('throttle:120,1,session');

    // Before installing nothing is kept between requests (`useInstallDefaults`), so
    // these limits don't count yet: what protects the set-up is how long its code is.
    Route::middleware('installed:no')->prefix('install')->group(function () {
        Route::get('status', [InstallController::class, 'status'])->middleware('throttle:60,1,install-status');
        Route::post('code', [InstallController::class, 'checkCode'])->middleware('throttle:10,1,install-code');
        Route::post('database', [InstallController::class, 'checkDatabase'])->middleware('throttle:20,1,install-database');
        Route::post('/', [InstallController::class, 'store'])->middleware('throttle:10,1,install');
    });

    Route::middleware('installed')->group(function () {

        Route::prefix('auth')->group(function () {
            // Per address, across accounts: one machine trying many emails (each account also has its own limits).
            Route::post('login', [LoginController::class, 'store'])->middleware(['not-demo', 'throttle:30,1,login']);
            Route::post('logout', [LoginController::class, 'destroy'])->middleware('auth');
            Route::post('forgot-password', [PasswordResetController::class, 'sendLink'])->middleware(['not-demo', 'throttle:6,1,forgot-password']);
            Route::post('reset-password', [PasswordResetController::class, 'reset'])->middleware(['not-demo', 'throttle:6,1,reset-password']);
            Route::post('demo', [DemoLoginController::class, 'store'])->middleware('throttle:30,1,demo-login');
            Route::post('two-factor', [TwoFactorLoginController::class, 'store'])->middleware(['not-demo', 'throttle:10,1,two-factor-login']);
        });

        Route::middleware(['auth', 'throttle:reads', 'throttle:writes'])->group(function () {
            // Open while a database update is pending, so a manager can run it.
            Route::middleware(['role:manager', 'two-step'])->prefix('manager/system')->group(__DIR__.'/manager-system.php');

            Route::middleware(['up-to-date', NoteShownLanguage::class])->group(function () {
                Route::put('profile', [ProfileController::class, 'update']);
                Route::put('profile/password', [ProfileController::class, 'updatePassword'])->middleware('not-demo');

                Route::middleware(['not-demo', 'throttle:10,1,two-factor-setup'])->group(function () {
                    Route::post('profile/two-factor', [TwoFactorController::class, 'store']);
                    Route::post('profile/two-factor/confirm', [TwoFactorController::class, 'confirm']);
                    Route::delete('profile/two-factor', [TwoFactorController::class, 'destroy']);
                });

                // The rest is closed to a manager who has yet to turn on two-step login.
                Route::middleware('two-step')->group(function () {
                    // The school's events (drafts only for managers, below).
                    Route::get('events', [EventController::class, 'index']);
                    Route::post('events/seen', [EventController::class, 'seen']);
                    Route::put('events/preferences', [EventController::class, 'preferences']);
                    Route::get('events/{event}', [EventController::class, 'show']);
                    Route::get('events/{event}/poster', [EventController::class, 'poster']);
                    Route::get('events/{event}/calendar.ics', [EventController::class, 'calendar']);

                    // Class recaps, videos and notes: everyone sees those of their classes (App\Support\Recaps\RecapAccess).
                    Route::get('recaps', [RecapController::class, 'index']);
                    Route::post('recaps/seen', [RecapController::class, 'seen']);
                    Route::get('recaps/{recap}/video', [RecapController::class, 'video']);
                    Route::get('recaps/{recap}/poster', [RecapController::class, 'poster']);

                    // What the person was told, and notifications on their own phones and computers.
                    Route::get('notices', [NoticeController::class, 'index']);
                    Route::post('notices/seen', [NoticeController::class, 'seen']);
                    Route::get('push', [PushController::class, 'show']);
                    Route::post('push/devices', [PushController::class, 'store'])->middleware('not-demo');
                    Route::delete('push/devices/{device}', [PushController::class, 'destroy'])->whereNumber('device');
                    Route::put('push/choices', [PushController::class, 'choose']);
                    Route::post('push/test', [PushController::class, 'test'])->middleware(['not-demo', 'throttle:5,1,push-test']);

                    Route::middleware('role:manager,teacher')->group(function () {
                        Route::post('sessions/{session}/recap', [RecapUploadController::class, 'store'])->middleware('not-demo');
                        // A video is many pieces: they have a limit of their own.
                        Route::put('recaps/{recap}/pieces', [RecapUploadController::class, 'piece'])
                            ->withoutMiddleware('throttle:writes')->middleware(['not-demo', 'throttle:recap-pieces']);
                        Route::post('recaps/{recap}/finish', [RecapUploadController::class, 'finish'])->middleware('not-demo');
                        Route::put('sessions/{session}/note', [RecapController::class, 'note']);
                        Route::delete('recaps/{recap}', [RecapController::class, 'destroy']);
                    });

                    Route::middleware('role:manager')->prefix('manager')->group(__DIR__.'/manager-school.php');
                    Route::middleware('role:manager')->prefix('manager')->group(__DIR__.'/manager-dates.php');
                    Route::middleware('role:manager')->prefix('manager')->group(__DIR__.'/manager-students.php');
                    Route::middleware('role:teacher')->prefix('teacher')->group(__DIR__.'/teacher.php');
                    Route::middleware('role:student')->prefix('student')->group(__DIR__.'/student.php');
                });
            });
        });
    });
});
