<?php

use App\Http\Controllers\Auth\DemoLoginController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\PasswordResetController;
use App\Http\Controllers\Auth\TwoFactorLoginController;
use App\Http\Controllers\CalendarFeedController;
use App\Http\Controllers\EventController;
use App\Http\Controllers\InstallController;
use App\Http\Controllers\Manager\AbsenceController;
use App\Http\Controllers\Manager\ActivityController;
use App\Http\Controllers\Manager\BackupController;
use App\Http\Controllers\Manager\BadgeController;
use App\Http\Controllers\Manager\ChallengeController;
use App\Http\Controllers\Manager\ClassSessionController;
use App\Http\Controllers\Manager\ClassStatsController;
use App\Http\Controllers\Manager\CoupleController;
use App\Http\Controllers\Manager\DanceClassController;
use App\Http\Controllers\Manager\DashboardController;
use App\Http\Controllers\Manager\DisciplineController;
use App\Http\Controllers\Manager\DriftingController;
use App\Http\Controllers\Manager\EnrolmentController;
use App\Http\Controllers\Manager\EventController as ManagerEventController;
use App\Http\Controllers\Manager\HandCoverController;
use App\Http\Controllers\Manager\HealthController;
use App\Http\Controllers\Manager\HolidayController;
use App\Http\Controllers\Manager\IncomeController;
use App\Http\Controllers\Manager\LevelController;
use App\Http\Controllers\Manager\ManagerController;
use App\Http\Controllers\Manager\OutboxController;
use App\Http\Controllers\Manager\PartnerRequestController as ManagerPartnerRequestController;
use App\Http\Controllers\Manager\PersonalDataController;
use App\Http\Controllers\Manager\RenewalController;
use App\Http\Controllers\Manager\RenewalReminderController;
use App\Http\Controllers\Manager\RoomController;
use App\Http\Controllers\Manager\SessionTeachersController;
use App\Http\Controllers\Manager\SessionTimesController;
use App\Http\Controllers\Manager\SettingsController;
use App\Http\Controllers\Manager\SkinController;
use App\Http\Controllers\Manager\StatsController;
use App\Http\Controllers\Manager\StudentController;
use App\Http\Controllers\Manager\StudentPauseController;
use App\Http\Controllers\Manager\StudentStatsController;
use App\Http\Controllers\Manager\SystemController;
use App\Http\Controllers\Manager\TeacherAbsenceController;
use App\Http\Controllers\Manager\TeacherController;
use App\Http\Controllers\Manager\TermChangeController;
use App\Http\Controllers\Manager\TermController;
use App\Http\Controllers\Manager\TermPriceController;
use App\Http\Controllers\Manager\TopStudentsController;
use App\Http\Controllers\Manager\TwoFactorController as ManagerTwoFactorController;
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

        Route::middleware(['auth', 'throttle:writes'])->group(function () {
            // Open while a database update is pending, so a manager can run it.
            Route::middleware('role:manager')->prefix('manager/system')->group(function () {
                Route::get('/', [SystemController::class, 'show']);
                // The demo applies updates when it makes the example school again.
                Route::post('update', [SystemController::class, 'update'])->middleware('not-demo');
                Route::put('mail', [SystemController::class, 'updateMail'])->middleware(['up-to-date', 'not-demo']);
                Route::post('test-email', [SystemController::class, 'testEmail'])->middleware(['throttle:5,1,test-email', 'not-demo']);
                Route::delete('demo-data', [SystemController::class, 'destroyDemoData'])->middleware(['up-to-date', 'not-demo']);
                Route::get('outbox', [OutboxController::class, 'index'])->middleware('up-to-date');
                Route::post('outbox/retry', [OutboxController::class, 'retry'])->middleware('up-to-date');
                // Copies of the database stay reachable during an update, to go back if it fails.
                Route::get('backups', [BackupController::class, 'index']);
                Route::middleware('not-demo')->group(function () {
                    Route::post('backups', [BackupController::class, 'store'])->middleware('throttle:6,1,backup');
                    // Each asks for the manager's password: few tries a minute, so it cannot be guessed here.
                    Route::post('backups/{name}/download', [BackupController::class, 'download'])->middleware('throttle:6,1,backup-download');
                    Route::post('backups/{name}/restore', [BackupController::class, 'restore'])->middleware('throttle:3,1,restore');
                    Route::delete('backups/{name}', [BackupController::class, 'destroy'])->middleware('throttle:6,1,backup-delete');
                    Route::put('https', [BackupController::class, 'https'])->middleware('up-to-date');
                    Route::put('update-check', [SystemController::class, 'updateCheck'])->middleware('up-to-date');
                    // Everyone who opens the login page sees this link.
                    Route::put('source', [SystemController::class, 'updateSource'])->middleware('up-to-date');
                });
                // Who did what and from where: not for demo visitors either.
                Route::get('activity', [ActivityController::class, 'index'])->middleware('not-demo');
                // Server details: not for demo visitors.
                Route::get('health', [HealthController::class, 'show'])->middleware(['throttle:20,1,health', 'not-demo']);
                Route::get('diagnostics', [HealthController::class, 'diagnostics'])->middleware(['throttle:20,1,diagnostics', 'not-demo']);
            });

            Route::middleware(['up-to-date', NoteShownLanguage::class])->group(function () {
                Route::put('profile', [ProfileController::class, 'update']);
                Route::put('profile/password', [ProfileController::class, 'updatePassword'])->middleware('not-demo');
                // For every role, but closed like the rest to a manager who has yet to turn on two-step login.
                Route::middleware('role:manager,teacher,student')->group(function () {
                    // The school's events (drafts only for managers, below).
                    Route::get('events', [EventController::class, 'index']);
                    Route::post('events/seen', [EventController::class, 'seen']);
                    Route::put('events/preferences', [EventController::class, 'preferences']);
                    Route::get('events/{event}', [EventController::class, 'show']);
                    Route::get('events/{event}/poster', [EventController::class, 'poster']);

                    // Class recaps, videos and notes: everyone sees those of their classes (App\Support\Recaps\RecapAccess).
                    Route::get('recaps', [RecapController::class, 'index']);
                    Route::post('recaps/seen', [RecapController::class, 'seen']);
                    Route::get('recaps/{recap}/video', [RecapController::class, 'video']);
                    Route::get('recaps/{recap}/poster', [RecapController::class, 'poster']);
                });
                Route::middleware('role:manager,teacher')->group(function () {
                    Route::post('sessions/{session}/recap', [RecapUploadController::class, 'store'])->middleware('not-demo');
                    // A video is many pieces: they have a limit of their own.
                    Route::put('recaps/{recap}/pieces', [RecapUploadController::class, 'piece'])
                        ->withoutMiddleware('throttle:writes')->middleware(['not-demo', 'throttle:recap-pieces']);
                    Route::post('recaps/{recap}/finish', [RecapUploadController::class, 'finish'])->middleware('not-demo');
                    Route::put('sessions/{session}/note', [RecapController::class, 'note']);
                    Route::delete('recaps/{recap}', [RecapController::class, 'destroy']);
                });

                // What the person was told, and notifications on their own phones and computers.
                Route::middleware('role:manager,teacher,student')->group(function () {
                    Route::get('notices', [NoticeController::class, 'index']);
                    Route::post('notices/seen', [NoticeController::class, 'seen']);
                    Route::get('push', [PushController::class, 'show']);
                    Route::post('push/devices', [PushController::class, 'store'])->middleware('not-demo');
                    Route::delete('push/devices/{device}', [PushController::class, 'destroy'])->whereNumber('device');
                    Route::put('push/choices', [PushController::class, 'choose']);
                    Route::post('push/test', [PushController::class, 'test'])->middleware(['not-demo', 'throttle:5,1,push-test']);
                });

                Route::middleware(['not-demo', 'throttle:10,1,two-factor-setup'])->group(function () {
                    Route::post('profile/two-factor', [TwoFactorController::class, 'store']);
                    Route::post('profile/two-factor/confirm', [TwoFactorController::class, 'confirm']);
                    Route::delete('profile/two-factor', [TwoFactorController::class, 'destroy']);
                });

                Route::middleware('role:manager')->prefix('manager')->group(function () {
                    Route::get('settings', [SettingsController::class, 'show']);
                    Route::put('settings', [SettingsController::class, 'update']);

                    Route::get('skins', [SkinController::class, 'index']);
                    Route::middleware('not-demo')->group(function () {
                        Route::post('skins', [SkinController::class, 'store'])->middleware('throttle:20,1,add-skin');
                        Route::delete('skins/{id}', [SkinController::class, 'destroy']);
                    });

                    Route::get('managers', [ManagerController::class, 'index']);
                    Route::post('managers', [ManagerController::class, 'store'])->middleware(['throttle:10,1,add-manager', 'not-demo']);
                    Route::put('managers/{manager}', [ManagerController::class, 'update'])->middleware('not-demo');
                    Route::post('managers/{manager}/invite', [ManagerController::class, 'invite'])->middleware('throttle:10,1,invite-manager');

                    Route::apiResource('disciplines', DisciplineController::class)->except('show');
                    Route::post('disciplines/{discipline}/levels', [LevelController::class, 'store']);
                    Route::put('disciplines/{discipline}/levels/order', [LevelController::class, 'reorder']);
                    Route::put('levels/{level}', [LevelController::class, 'update']);
                    Route::delete('levels/{level}', [LevelController::class, 'destroy']);

                    Route::apiResource('rooms', RoomController::class)->except('show');
                    Route::apiResource('terms', TermController::class)->except('show');
                    Route::get('terms/{term}/prices', [TermPriceController::class, 'show']);
                    Route::put('terms/{term}/prices', [TermPriceController::class, 'update']);
                    Route::get('holidays/preview', [HolidayController::class, 'preview']);
                    Route::apiResource('holidays', HolidayController::class)->except('show');
                    Route::apiResource('classes', DanceClassController::class)->except('show');
                    Route::get('classes/{class}/reach', [DanceClassController::class, 'reach']);
                    Route::delete('classes/{class}/schedule-change', [DanceClassController::class, 'cancelChange']);

                    Route::get('teachers', [TeacherController::class, 'index']);
                    Route::post('teachers', [TeacherController::class, 'store'])->middleware(['throttle:10,1,add-teacher', 'not-demo']);
                    Route::put('teachers/{teacher}', [TeacherController::class, 'update']);
                    Route::post('teachers/{teacher}/invite', [TeacherController::class, 'invite'])->middleware('throttle:10,1,invite-teacher');

                    Route::delete('users/{user}/two-factor', [ManagerTwoFactorController::class, 'destroy'])->middleware('not-demo');
                    // For good, and with the manager's password: few tries a minute.
                    Route::delete('users/{user}/personal-data', [PersonalDataController::class, 'destroy'])->middleware(['throttle:6,1,personal-data', 'not-demo']);

                    Route::get('dashboard', [DashboardController::class, 'index']);
                    Route::get('stats', [StatsController::class, 'show']);
                    Route::get('stats/classes/{class}', [ClassStatsController::class, 'show']);
                    Route::get('stats/students/{student}', [StudentStatsController::class, 'show']);
                    Route::get('stats/income', [IncomeController::class, 'show']);
                    Route::get('stats/top-students', [TopStudentsController::class, 'index']);
                    Route::get('students/{student}/achievements', [StudentStatsController::class, 'achievements']);
                    Route::get('students/{student}/levels', [StudentStatsController::class, 'levels']);

                    Route::apiResource('badges', BadgeController::class)->except('show');
                    Route::get('badges/{badge}/awards', [BadgeController::class, 'awards']);
                    Route::post('badges/{badge}/awards', [BadgeController::class, 'award']);
                    Route::delete('badge-awards/{award}', [BadgeController::class, 'removeAward']);

                    Route::get('sessions', [ClassSessionController::class, 'index']);
                    Route::get('sessions/{session}', [ClassSessionController::class, 'show']);
                    Route::patch('sessions/{session}', [ClassSessionController::class, 'update']);
                    Route::put('sessions/{session}/times', [SessionTimesController::class, 'update']);
                    Route::get('sessions/{session}/teachers', [SessionTeachersController::class, 'index']);
                    Route::put('sessions/{session}/teachers', [SessionTeachersController::class, 'update']);
                    Route::put('teacher-absences/{teacherAbsence}', [TeacherAbsenceController::class, 'update']);
                    Route::post('sessions/{session}/absences', [AbsenceController::class, 'store']);
                    Route::delete('absences/{absence}', [AbsenceController::class, 'destroy']);
                    Route::get('sessions/{session}/cover', [HandCoverController::class, 'index']);
                    Route::post('sessions/{session}/cover', [HandCoverController::class, 'store']);
                    Route::delete('spots/{claim}', [ClassSessionController::class, 'releaseSpot']);

                    Route::get('students/drifting', [DriftingController::class, 'index']);
                    Route::put('students/{student}/reached-out', [DriftingController::class, 'reachedOut']);
                    Route::post('students/{student}/pauses', [StudentPauseController::class, 'store']);
                    Route::put('pauses/{pause}', [StudentPauseController::class, 'update']);
                    Route::delete('pauses/{pause}', [StudentPauseController::class, 'destroy']);
                    Route::apiResource('challenges', ChallengeController::class)->except('show');

                    Route::post('events/conflicts', [ManagerEventController::class, 'conflicts']);
                    Route::post('events/{event}/duplicate', [ManagerEventController::class, 'duplicate']);
                    Route::apiResource('events', ManagerEventController::class);

                    Route::post('students/import/check', [StudentController::class, 'checkImport'])->middleware(['throttle:60,1,check-import', 'not-demo']);
                    Route::post('students/import', [StudentController::class, 'import'])->middleware(['throttle:10,1,import-students', 'not-demo']);
                    Route::post('students/reminders', [RenewalReminderController::class, 'store'])->middleware('throttle:10,1,remind-students');
                    Route::post('students/invitations', [StudentController::class, 'inviteMany'])->middleware('throttle:30,1,invite-students');
                    Route::apiResource('students', StudentController::class)->except('destroy')->middlewareFor('store', 'not-demo');
                    Route::get('students/{student}/absences', [AbsenceController::class, 'forStudent']);
                    Route::post('students/{student}/recoveries', [AbsenceController::class, 'useRecovery']);
                    Route::delete('recoveries/{use}', [AbsenceController::class, 'undoRecovery']);
                    Route::post('students/{student}/invite', [StudentController::class, 'invite'])->middleware('throttle:10,1,invite-student');

                    Route::get('terms/{term}/enrolments', [EnrolmentController::class, 'overview']);
                    Route::get('terms/{term}/renewable', [RenewalController::class, 'index']);
                    Route::post('terms/{term}/renew', [RenewalController::class, 'store']);
                    Route::get('term-change', [TermChangeController::class, 'show']);
                    Route::put('term-change/{term}/students/{student}', [TermChangeController::class, 'mark']);
                    Route::post('term-change/{term}/enrol', [TermChangeController::class, 'enrol']);
                    Route::get('classes/{class}/enrolments', [EnrolmentController::class, 'roster']);
                    Route::post('enrolments', [EnrolmentController::class, 'store']);
                    Route::post('enrolments/{enrolment}/move', [EnrolmentController::class, 'move']);
                    Route::put('enrolments/{enrolment}', [EnrolmentController::class, 'update']);
                    Route::delete('enrolments/{enrolment}', [EnrolmentController::class, 'destroy']);
                    Route::post('couples', [CoupleController::class, 'store']);
                    Route::post('couples/{couple}/swap-roles', [CoupleController::class, 'swapRoles']);
                    Route::delete('couples/{couple}', [CoupleController::class, 'destroy']);
                    Route::get('partner-requests', [ManagerPartnerRequestController::class, 'index']);
                    Route::post('partner-requests/{partnerRequest}/approve', [ManagerPartnerRequestController::class, 'approve']);
                    Route::delete('partner-requests/{partnerRequest}', [ManagerPartnerRequestController::class, 'destroy']);
                });

                Route::middleware('role:teacher')->prefix('teacher')->group(__DIR__.'/teacher.php');

                Route::middleware('role:student')->prefix('student')->group(__DIR__.'/student.php');
            });
        });
    });
});
