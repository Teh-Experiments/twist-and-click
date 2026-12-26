<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\PartnerRequestResource;
use App\Models\DanceClass;
use App\Models\PartnerRequest;
use App\Models\Term;
use App\Support\Partners\PartnerRequests;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** A student asks to be linked with a partner in a class, and answers those who ask them. */
class PartnerRequestController extends Controller
{
    public function __construct(private readonly PartnerRequests $requests) {}

    /** The ones they sent, the ones waiting for their answer or accepted by them, and whether partner emails reach them. */
    public function index(Request $request): JsonResponse
    {
        $student = $request->user();

        return response()->json([
            'sent' => PartnerRequestResource::collection($this->requests->sentBy($student)),
            'received' => PartnerRequestResource::collection($this->requests->waitingFor($student)),
            'accepted' => PartnerRequestResource::collection($this->requests->acceptedBy($student)),
        ]);
    }

    /** The answer is the same whether or not the address is a student's. */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'dance_class_id' => ['required', 'integer', 'exists:dance_classes,id'],
            'term_id' => ['required', 'integer', 'exists:terms,id'],
            'email' => ['required', 'email', 'max:255'],
        ]);
        $sent = $this->requests->ask(
            $request->user(),
            DanceClass::query()->with('discipline')->findOrFail((int) $data['dance_class_id']),
            Term::query()->findOrFail((int) $data['term_id']),
            $data['email'],
        );

        return response()->json(['data' => new PartnerRequestResource($sent)], 201);
    }

    /** Yes or no, from the person asked. */
    public function update(Request $request, PartnerRequest $partnerRequest): JsonResponse
    {
        $data = $request->validate(['accept' => ['required', 'boolean']]);
        $answered = $this->requests->answer($partnerRequest, $request->user(), (bool) $data['accept']);

        return response()->json(['data' => new PartnerRequestResource($answered)]);
    }

    /** Taken back by whoever asked, or cleared once answered. */
    public function destroy(Request $request, PartnerRequest $partnerRequest): Response
    {
        $this->requests->clear($partnerRequest, $request->user());

        return response()->noContent();
    }
}
