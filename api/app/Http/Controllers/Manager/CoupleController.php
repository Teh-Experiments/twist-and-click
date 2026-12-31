<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\ClassCouple;
use App\Models\DanceClass;
use App\Models\Term;
use App\Models\User;
use App\Rules\PersonRules;
use App\Support\Enrolment\RoleChanges;
use App\Support\Partners\Couples;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Links two students of a class as a couple, unlinks them, and swaps their roles. */
class CoupleController extends Controller
{
    public function __construct(private readonly Couples $couples) {}

    /** Both must already be in the class; to enrol them too, see the enrolments. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'dance_class_id' => ['required', 'integer', 'exists:dance_classes,id'],
            'term_id' => ['required', 'integer', 'exists:terms,id'],
            'user_id' => ['required', ...PersonRules::student()],
            'partner_id' => ['required', ...PersonRules::student(), 'different:user_id'],
        ]);
        $couple = $this->couples->link(
            DanceClass::query()->with('discipline')->findOrFail((int) $data['dance_class_id']),
            Term::query()->findOrFail((int) $data['term_id']),
            User::query()->findOrFail((int) $data['user_id']),
            User::query()->findOrFail((int) $data['partner_id']),
        );

        return response()->json(['data' => ['id' => $couple->id]], 201);
    }

    /** From the class's next date on; the classes already held keep it. */
    public function destroy(ClassCouple $couple): Response
    {
        $this->couples->unlink($couple);

        return response()->noContent();
    }

    /** The leader follows and the follower leads, from the class's next date on. */
    public function swapRoles(ClassCouple $couple, RoleChanges $roles): Response
    {
        $roles->swap($couple);

        return response()->noContent();
    }
}
