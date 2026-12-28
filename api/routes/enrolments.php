<?php

use App\Http\Controllers\Manager\CoupleController;
use App\Http\Controllers\Manager\EnrolmentController;
use App\Http\Controllers\Manager\PartnerRequestController;
use App\Http\Controllers\Manager\RenewalController;
use App\Http\Controllers\Manager\TermChangeController;
use App\Http\Controllers\Manager\WaitlistController;
use Illuminate\Support\Facades\Route;

// Who is in which class, with whom and who waits for a place, for managers, under /api/manager (see api.php).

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
