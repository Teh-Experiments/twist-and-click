<?php

use App\Http\Controllers\Manager\BadgeController;
use App\Http\Controllers\Manager\ChallengeController;
use App\Http\Controllers\Manager\ClassLimitController;
use App\Http\Controllers\Manager\ClassStatsController;
use App\Http\Controllers\Manager\DanceClassController;
use App\Http\Controllers\Manager\DashboardController;
use App\Http\Controllers\Manager\DisciplineController;
use App\Http\Controllers\Manager\EventController as ManagerEventController;
use App\Http\Controllers\Manager\HolidayController;
use App\Http\Controllers\Manager\IncomeController;
use App\Http\Controllers\Manager\LevelController;
use App\Http\Controllers\Manager\ManagerController;
use App\Http\Controllers\Manager\PersonalDataController;
use App\Http\Controllers\Manager\RoomController;
use App\Http\Controllers\Manager\SettingsController;
use App\Http\Controllers\Manager\SkinController;
use App\Http\Controllers\Manager\StatsController;
use App\Http\Controllers\Manager\StudentStatsController;
use App\Http\Controllers\Manager\TeacherController;
use App\Http\Controllers\Manager\TermController;
use App\Http\Controllers\Manager\TermPriceController;
use App\Http\Controllers\Manager\TopStudentsController;
use App\Http\Controllers\Manager\TwoFactorController as ManagerTwoFactorController;
use Illuminate\Support\Facades\Route;

// The school's set-up, its statistics, badges and events, for managers, under /api/manager (see api.php).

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
Route::get('class-limits', [ClassLimitController::class, 'index']);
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

Route::apiResource('challenges', ChallengeController::class)->except('show');

Route::post('events/conflicts', [ManagerEventController::class, 'conflicts']);
Route::post('events/{event}/duplicate', [ManagerEventController::class, 'duplicate']);
Route::apiResource('events', ManagerEventController::class);
