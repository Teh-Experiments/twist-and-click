<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Support\Events\EventConflicts;
use App\Support\Events\EventMailer;
use App\Support\Events\EventPresenter;
use App\Support\Events\EventWriter;
use App\Support\Schedule\SessionScheduler;
use App\Support\Security\Audit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * The school's events for managers: socials, parties, workshops and the
 * like, drafts included. Students sign up on the school's own form or
 * ticket page, which the event links to.
 */
class EventController extends Controller
{
    public function __construct(
        private readonly EventPresenter $presenter,
        private readonly EventWriter $writer,
        private readonly EventMailer $mailer,
        private readonly SessionScheduler $scheduler,
    ) {}

    /** Every event, the latest created first; the app groups them. */
    public function index(): JsonResponse
    {
        $today = $this->scheduler->today()->toDateString();
        $events = Event::query()->with(EventPresenter::WITH)->orderByDesc('id')->get();

        return response()->json(['data' => $events->map(fn (Event $e) => $this->presenter->present($e, $today))->values()]);
    }

    public function show(Event $event): JsonResponse
    {
        return response()->json(['data' => $this->presenter->present($event, $this->scheduler->today()->toDateString())]);
    }

    public function store(Request $request): JsonResponse
    {
        return $this->save($request, new Event, 201);
    }

    public function update(Request $request, Event $event): JsonResponse
    {
        return $this->save($request, $event, 200);
    }

    /** A copy as a draft, with no dates, to run the event again. */
    public function duplicate(Request $request, Event $event): JsonResponse
    {
        $copy = $this->writer->duplicate($event, $request->user());

        return response()->json(['data' => $this->presenter->present($copy, $this->scheduler->today()->toDateString())], 201);
    }

    public function destroy(Event $event): Response
    {
        Audit::record('event_deleted', null, $event->name);
        $event->delete();

        return response()->noContent();
    }

    /**
     * Classes and other events in the same room at the same time, and holidays, on the dates given. Not saved.
     *
     * @response array{data: list<array{date: string, kind: 'class'|'event'|'holiday', name: string, session_id?: int}>}
     */
    public function conflicts(Request $request, EventConflicts $conflicts): JsonResponse
    {
        $data = $request->validate([
            'room_id' => ['nullable', 'integer'],
            // The event being edited, if it has been saved: it does not run into itself.
            'event_id' => ['sometimes', 'nullable', 'integer'],
            'dates' => ['present', 'array', 'max:100'],
            'dates.*.starts_on' => ['required', 'date_format:Y-m-d'],
            'dates.*.ends_on' => ['nullable', 'date_format:Y-m-d'],
            'dates.*.starts_at' => ['nullable', 'date_format:H:i'],
            'dates.*.ends_at' => ['nullable', 'date_format:H:i'],
        ]);

        return response()->json(['data' => $conflicts->find($data['room_id'] ?? null, $data['dates'], $data['event_id'] ?? null)]);
    }

    private function save(Request $request, Event $event, int $status): JsonResponse
    {
        $data = $this->writer->validated($request, ! $event->exists);
        $what = $this->writer->save($event, $data, $request->user());
        $emailed = $what !== null && ($data['notify'] ?? false) ? $this->mailer->tell($event, $what) : 0;

        return response()->json([
            'data' => $this->presenter->present($event->refresh(), $this->scheduler->today()->toDateString()),
            // How many students were emailed about it.
            'emailed' => $emailed,
        ], $status);
    }
}
