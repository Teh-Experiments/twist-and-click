<?php

namespace App\Http\Controllers\Manager;

use App\Enums\DanceRole;
use App\Enums\PriceUnit;
use App\Http\Controllers\Controller;
use App\Models\PartnerRequest;
use App\Support\Partners\PartnerRequestList;
use App\Support\Partners\PartnerRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** Students' requests to be linked with a partner, for a manager to approve or turn down. */
class PartnerRequestController extends Controller
{
    public function __construct(private readonly PartnerRequests $requests) {}

    /** The ones the partner has accepted first, then those still waiting for the partner. */
    public function index(PartnerRequestList $list): JsonResponse
    {
        return response()->json(['data' => $list->rows()]);
    }

    /** Links the two; a partner who is not in the class is enrolled in it. */
    public function approve(Request $request, PartnerRequest $partnerRequest): JsonResponse
    {
        $data = $request->validate([
            // For a partner to enrol; empty: the role that goes with the student's.
            'role' => ['sometimes', 'nullable', Rule::enum(DanceRole::class)],
            'price_unit' => ['sometimes', 'nullable', Rule::enum(PriceUnit::class)],
        ]);
        $couple = $this->requests->approve($partnerRequest, $data['role'] ?? null, $data['price_unit'] ?? null);

        return response()->json(['data' => ['id' => $couple->id]], 201);
    }

    /** The student sees that the school did not approve it. */
    public function destroy(PartnerRequest $partnerRequest): Response
    {
        $this->requests->reject($partnerRequest);

        return response()->noContent();
    }
}
