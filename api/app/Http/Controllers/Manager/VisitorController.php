<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\ClassSession;
use App\Models\SessionVisitor;
use App\Support\Attendance\Visitors;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** People without an account who come to one class date only. */
class VisitorController extends Controller
{
    /** For the teachers' form too. */
    public const RULES = [
        'name' => ['required', 'string', 'max:120'],
        'role' => ['nullable', 'in:leader,follower,both'],
        'note' => ['nullable', 'string', 'max:200'],
        'confirm' => ['sometimes', 'boolean'],
    ];

    public const PRICE = ['price' => ['nullable', 'numeric', 'min:0', TermPriceController::MAX]];

    public function __construct(private readonly Visitors $visitors) {}

    /**
     * They count as coming that day, even over the places of the room. They
     * pay the class's price for a single class unless it says another one,
     * which it must when the class has none. Someone called like one of the
     * students on the list is only added with `confirm`.
     */
    public function store(Request $request, ClassSession $session): JsonResponse
    {
        $data = $request->validate(self::RULES + self::PRICE);
        if (! $request->boolean('confirm') && $question = $this->visitors->question($session, $data['name'])) {
            return response()->json(['message' => $question, 'confirm_required' => true], 409);
        }
        $visitor = $this->visitors->add($session, $data, $request->user(), priced: true);

        return response()->json(['data' => ['id' => $visitor->id]], 201);
    }

    /** What they pay: empty is the class's price for a single class. */
    public function update(Request $request, SessionVisitor $visitor): Response
    {
        $this->visitors->price($visitor, $request->validate(['price' => ['present', ...self::PRICE['price']]])['price']);

        return response()->noContent();
    }

    public function destroy(SessionVisitor $visitor): Response
    {
        $this->visitors->remove($visitor);

        return response()->noContent();
    }
}
