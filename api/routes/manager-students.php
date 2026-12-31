<?php

use App\Http\Controllers\Manager\AbsenceController;
use App\Http\Controllers\Manager\CoupleController;
use App\Http\Controllers\Manager\DriftingController;
use App\Http\Controllers\Manager\EnrolmentController;
use App\Http\Controllers\Manager\PartnerRequestController;
use App\Http\Controllers\Manager\RenewalController;
use App\Http\Controllers\Manager\RenewalReminderController;
use App\Http\Controllers\Manager\StudentController;
use App\Http\Controllers\Manager\StudentPauseController;
use App\Http\Controllers\Manager\TermChangeController;
use App\Http\Controllers\Manager\WaitlistController;
use Illuminate\Support\Facades\Route;

// The students, and who is in which class, with whom and who waits for a place, for managers, under /api/manager (see api.php).

Route::get('students/drifting', [DriftingController::class, 'index']);
Route::put('students/{student}/reached-out', [DriftingController::class, 'reachedOut']);
Route::post('students/{student}/pauses', [StudentPauseController::class, 'store']);
Route::put('pauses/{pause}', [StudentPauseController::class, 'update']);
Route::delete('pauses/{pause}', [StudentPauseController::class, 'destroy']);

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
Route::get('partner-requests', [PartnerRequestController::class, 'index']);
Route::post('partner-requests/{partnerRequest}/approve', [PartnerRequestController::class, 'approve']);
Route::delete('partner-requests/{partnerRequest}', [PartnerRequestController::class, 'destroy']);
Route::get('classes/{class}/waitlist', [WaitlistController::class, 'index']);
Route::post('classes/{class}/waitlist', [WaitlistController::class, 'store']);
Route::post('waitlist/{entry}/enrol', [WaitlistController::class, 'enrol']);
Route::delete('waitlist/{entry}', [WaitlistController::class, 'destroy']);
