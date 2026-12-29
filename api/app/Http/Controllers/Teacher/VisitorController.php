<?php

namespace App\Http\Controllers\Teacher;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Manager\VisitorController as ManagerVisitorController;
use App\Models\ClassSession;
use App\Models\SessionVisitor;
use App\Support\Attendance\Visitors;
use App\Support\Schedule\TeacherAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Someone turns up for one class only: the teacher writes them down, on any
 * date they see. They take back only the ones they added themselves. Prices
 * are the managers' matter, who see when a visitor has none.
 */
class VisitorController extends Controller
{
    public function __construct(private readonly Visitors $visitors, private readonly TeacherAccess $access) {}

    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $this->access->ensureCanSee($request->user(), $session);
        $data = $request->validate(ManagerVisitorController::RULES);
        if (! $request->boolean('confirm') && $question = $this->visitors->question($session, $data['name'])) {
            return response()->json(['message' => $question, 'confirm_required' => true], 409);
        }
        $visitor = $this->visitors->add($session, $data, $request->user());

        return response()->json(['data' => ['id' => $visitor->id]], 201);
    }

    public function destroy(Request $request, SessionVisitor $visitor): Response
    {
        $this->access->ensureCanSee($request->user(), $visitor->session);
        abort_unless($visitor->added_by === $request->user()->id, 422, __('school.visitor_not_yours'));
        $this->visitors->remove($visitor);

        return response()->noContent();
    }
}
