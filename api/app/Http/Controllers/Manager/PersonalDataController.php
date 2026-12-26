<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Privacy\ErasePerson;
use App\Support\Security\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Deleting a person's data for good, when they ask the school to (see
 * ErasePerson). For a student, a teacher or a manager who is deactivated;
 * it cannot be undone, so the manager types their password.
 */
class PersonalDataController extends Controller
{
    public function destroy(Request $request, User $user, ErasePerson $erase): JsonResponse
    {
        abort_if($user->erased_at !== null, 404);
        $request->validate(['current_password' => ['bail', 'required', 'string', 'current_password']]);
        $role = $user->role->value;
        abort_unless($erase->erase($user), 422, __('privacy.still_active'));
        // Who it was is the one thing the log must not keep.
        Audit::record('personal_data_deleted', detail: $role);

        return response()->json(null, 204);
    }
}
