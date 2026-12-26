<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\TeacherAbsence;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A teacher can't teach a date: a manager marks it as sorted out, or not yet. */
class TeacherAbsenceController extends Controller
{
    public function update(Request $request, TeacherAbsence $teacherAbsence): JsonResponse
    {
        $data = $request->validate(['handled' => ['required', 'boolean']]);
        $teacherAbsence->update(['handled_at' => $data['handled'] ? CarbonImmutable::now() : null]);

        return response()->json(['data' => ['id' => $teacherAbsence->id, 'handled' => $teacherAbsence->handled_at !== null]]);
    }
}
