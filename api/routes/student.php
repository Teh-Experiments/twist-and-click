<?php

use App\Http\Controllers\CalendarFeedController;
use App\Http\Controllers\Student\AbsenceController as StudentAbsenceController;
use App\Http\Controllers\Student\AchievementController;
use App\Http\Controllers\Student\BoardController;
use App\Http\Controllers\Student\CalendarController;
use App\Http\Controllers\Student\ClassController as StudentClassController;
use App\Http\Controllers\Student\EngagementController;
use App\Http\Controllers\Student\LevelController as StudentLevelController;
use App\Http\Controllers\Student\PartnerRequestController;
use App\Http\Controllers\Student\ProgressController;
use App\Http\Controllers\Student\SpotAlertController;
use App\Http\Controllers\Student\SpotController;
use App\Http\Controllers\Student\WaitlistController;
use App\Http\Middleware\EnsureBulletinBoard;
use Illuminate\Support\Facades\Route;

// A student's own pages, under /api/student (see api.php).

Route::get('sessions', [CalendarController::class, 'sessions']);
Route::get('classes', [CalendarController::class, 'classes']);
Route::get('classes/overview', [StudentClassController::class, 'index']);
Route::get('classes/{class}', [StudentClassController::class, 'show']);
Route::get('absences', [StudentAbsenceController::class, 'index']);
Route::post('absences', [StudentAbsenceController::class, 'storeMany']);
Route::post('sessions/{session}/absence', [StudentAbsenceController::class, 'store']);
Route::delete('sessions/{session}/absence', [StudentAbsenceController::class, 'destroy']);
Route::get('partner-requests', [PartnerRequestController::class, 'index']);
Route::post('partner-requests', [PartnerRequestController::class, 'store'])->middleware('throttle:10,1,ask-partner');
Route::put('partner-requests/{partnerRequest}', [PartnerRequestController::class, 'update']);
Route::delete('partner-requests/{partnerRequest}', [PartnerRequestController::class, 'destroy']);
Route::get('waitlist', [WaitlistController::class, 'index']);
Route::post('waitlist', [WaitlistController::class, 'store'])->middleware('throttle:20,1,join-waitlist');
Route::delete('waitlist/{entry}', [WaitlistController::class, 'destroy']);
Route::middleware(EnsureBulletinBoard::class)->prefix('board')->group(function () {
    Route::get('/', [BoardController::class, 'index']);
    Route::get('options', [BoardController::class, 'options']);
    Route::post('/', [BoardController::class, 'store'])->middleware('throttle:10,1,board-post');
    Route::delete('{post}', [BoardController::class, 'destroy'])->whereNumber('post');
    Route::put('{post}/interest', [BoardController::class, 'interested'])->whereNumber('post');
    Route::delete('{post}/interest', [BoardController::class, 'notInterested'])->whereNumber('post');
    Route::put('interests/{interest}', [BoardController::class, 'answer'])->whereNumber('interest');
});
Route::get('spots', [SpotController::class, 'index']);
Route::post('sessions/{session}/spot', [SpotController::class, 'store']);
Route::delete('sessions/{session}/spot', [SpotController::class, 'destroy']);
Route::get('calendar-link', [CalendarFeedController::class, 'link']);
Route::post('calendar-link/reset', [CalendarFeedController::class, 'reset']);
Route::get('spot-alerts', [SpotAlertController::class, 'index']);
Route::put('spot-alerts', [SpotAlertController::class, 'updateAll']);
Route::put('spot-alerts/{class}', [SpotAlertController::class, 'update']);
Route::get('progress', [ProgressController::class, 'show']);
Route::get('levels', [StudentLevelController::class, 'show']);
Route::get('achievements', [AchievementController::class, 'show']);
Route::post('achievements/seen', [AchievementController::class, 'seen']);
Route::put('achievements/preferences', [AchievementController::class, 'preferences']);
Route::put('goal', [EngagementController::class, 'goal']);
Route::get('challenges', [EngagementController::class, 'challenges']);
Route::get('term-summary', [EngagementController::class, 'wrapUp']);
