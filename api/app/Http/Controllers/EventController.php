<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\EventPoster;
use App\Support\Events\EventFeed;
use App\Support\Events\EventPresenter;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

/**
 * The school's events as students and teachers see them (and managers, on
 * Today): published and cancelled ones, with those that ended in the last
 * 30 days, plus the reader's own setting for the calendar link.
 */
class EventController extends Controller
{
    /** Days a past event stays on the students' Events page. */
    public const PAST_DAYS = 30;

    public function __construct(private readonly EventPresenter $presenter, private readonly SessionScheduler $scheduler) {}

    public function index(Request $request): JsonResponse
    {
        $today = $this->scheduler->today();
        $since = $today->subDays(self::PAST_DAYS)->toDateString();
        $events = Event::query()->visible()->with(EventPresenter::WITH)->orderBy('id')->get()
            ->map(fn (Event $e) => $this->presenter->present($e, $today->toDateString()))
            ->filter(fn (array $e) => $e['last_day'] === null || $e['last_day'] >= $since)
            ->values();
        $user = $request->user();

        return response()->json([
            'data' => $events,
            // When the reader last opened the Events page: newer events get a dot.
            'seen_at' => $user->events_seen_at?->toIso8601String(),
            // On until the reader turns it off.
            'calendar' => $user->calendar_events !== false,
        ]);
    }

    public function show(Request $request, Event $event): JsonResponse
    {
        abort_unless($event->isVisible() || $request->user()->isManager(), 404);

        return response()->json(['data' => $this->presenter->present($event, $this->scheduler->today()->toDateString())]);
    }

    /** The reader opened the Events page: the dot on the menu goes away. */
    public function seen(Request $request): JsonResponse
    {
        $request->user()->forceFill(['events_seen_at' => CarbonImmutable::now()])->save();

        return response()->json(['seen_at' => $request->user()->events_seen_at->toIso8601String()]);
    }

    /** Whether events are in the reader's calendar link. */
    public function preferences(Request $request): JsonResponse
    {
        $data = $request->validate(['calendar' => ['required', 'boolean']]);
        $user = $request->user();
        $user->forceFill(['calendar_events' => $data['calendar']])->save();

        return response()->json(['calendar' => (bool) $user->calendar_events]);
    }

    /** "Add to my calendar": the event's dates to come, as a calendar file. */
    public function calendar(Request $request, Event $event, EventFeed $feed): Response
    {
        abort_unless($event->isVisible() || $request->user()->isManager(), 404);
        $file = $feed->file($event, $this->scheduler->today()->toDateString());
        abort_if($file === null, 404);

        return response($file, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'attachment; filename="'.(Str::slug($event->name) ?: 'event').'.ics"',
        ]);
    }

    /** The poster; its address carries a fingerprint, so it is kept until it changes. */
    public function poster(Request $request, Event $event): Response
    {
        abort_unless($event->isVisible() || $request->user()->isManager(), 404);
        $image = EventPoster::query()->where('event_id', $event->id)->first()?->decoded();
        abort_if($image === null, 404);

        return response($image['bytes'], 200, [
            'Content-Type' => $image['type'],
            'Cache-Control' => 'private, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
