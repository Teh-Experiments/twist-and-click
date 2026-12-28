<?php

use App\Http\Controllers\Manager\AbsenceController;
use App\Http\Controllers\Manager\ClassSessionController;
use App\Http\Controllers\Manager\HandCoverController;
use App\Http\Controllers\Manager\SessionTeachersController;
use App\Http\Controllers\Manager\SessionTimesController;
use App\Http\Controllers\Manager\TeacherAbsenceController;
use App\Http\Controllers\Manager\VisitorController;
use Illuminate\Support\Facades\Route;

// The managers' calendar and what changes on one date of it, under /api/manager (see api.php).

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
Route::post('sessions/{session}/visitors', [VisitorController::class, 'store']);
Route::patch('visitors/{visitor}', [VisitorController::class, 'update']);
Route::delete('visitors/{visitor}', [VisitorController::class, 'destroy']);
