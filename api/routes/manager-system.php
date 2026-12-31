<?php

use App\Http\Controllers\Manager\ActivityController;
use App\Http\Controllers\Manager\BackupController;
use App\Http\Controllers\Manager\DemoDataController;
use App\Http\Controllers\Manager\HealthController;
use App\Http\Controllers\Manager\MailAccountController;
use App\Http\Controllers\Manager\OutboxController;
use App\Http\Controllers\Manager\SystemController;
use App\Http\Controllers\Manager\SystemSwitchesController;
use Illuminate\Support\Facades\Route;

// Settings > System, under /api/manager/system: open while a database update is pending, so a manager can run it (see api.php).

Route::get('/', [SystemController::class, 'show']);
// The demo applies updates when it makes the example school again.
Route::post('update', [SystemController::class, 'update'])->middleware('not-demo');
Route::put('mail', [MailAccountController::class, 'update'])->middleware(['up-to-date', 'not-demo']);
Route::post('test-email', [MailAccountController::class, 'test'])->middleware(['throttle:5,1,test-email', 'not-demo']);
Route::delete('demo-data', [DemoDataController::class, 'destroy'])->middleware(['up-to-date', 'not-demo', 'throttle:6,1,demo-data']);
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
    Route::put('https', [SystemSwitchesController::class, 'https'])->middleware('up-to-date');
    Route::put('update-check', [SystemSwitchesController::class, 'updateCheck'])->middleware('up-to-date');
    // Everyone who opens the login page sees this link.
    Route::put('source', [SystemSwitchesController::class, 'updateSource'])->middleware('up-to-date');
});
// Who did what and from where: not for demo visitors either.
Route::get('activity', [ActivityController::class, 'index'])->middleware('not-demo');
// Server details: not for demo visitors.
Route::get('health', [HealthController::class, 'show'])->middleware(['throttle:20,1,health', 'not-demo']);
Route::get('diagnostics', [HealthController::class, 'diagnostics'])->middleware(['throttle:20,1,diagnostics', 'not-demo']);
