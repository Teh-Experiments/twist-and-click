<?php

use App\Http\Controllers\CalendarFeedController;
use App\Http\Controllers\Teacher\AwayController;
use App\Http\Controllers\Teacher\NoShowController;
use App\Http\Controllers\Teacher\TeacherCalendarController;
use App\Http\Controllers\Teacher\VisitorController;
use Illuminate\Support\Facades\Route;

// A teacher's own pages, under /api/teacher (see api.php).

Route::get('sessions', [TeacherCalendarController::class, 'sessions']);
Route::get('sessions/{session}', [TeacherCalendarController::class, 'show']);
Route::post('sessions/{session}/no-shows', [NoShowController::class, 'store']);
Route::delete('absences/{absence}', [NoShowController::class, 'destroy']);
Route::post('sessions/{session}/absences', [NoShowController::class, 'notice']);
Route::post('sessions/{session}/visitors', [VisitorController::class, 'store']);
Route::delete('visitors/{visitor}', [VisitorController::class, 'destroy']);
Route::post('sessions/{session}/away', [AwayController::class, 'store']);
Route::delete('sessions/{session}/away', [AwayController::class, 'destroy']);
Route::get('calendar-link', [CalendarFeedController::class, 'link']);
Route::post('calendar-link/reset', [CalendarFeedController::class, 'reset']);
