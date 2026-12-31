<?php

namespace App\Support\Demo;

use App\Enums\EventState;
use App\Models\Event;
use App\Models\EventDate;
use App\Models\Room;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * The example schools' events, written by each school's profile as plain
 * lists and created here. Dates move with today, so there is always
 * something coming up, a series, an event with dates still to be announced
 * and one that just ended.
 *
 * An event is [name, kind, dates, fields...]: dates are made with on() and
 * monthly(); the other fields are the event's own (tagline, venue, price,
 * link => [url, label], extra => [url, label], room => room name...).
 */
class DemoSchoolEvents
{
    /** How many dates to come a monthly event has. */
    private const MONTHS = 3;

    /**
     * One date: a day with optional times, or a run of days until $last.
     *
     * @return array<string, string|null>
     */
    public static function on(CarbonImmutable $day, ?string $from = null, ?string $to = null, ?CarbonImmutable $last = null): array
    {
        return ['starts_on' => $day->toDateString(), 'ends_on' => $last?->toDateString(), 'starts_at' => $from, 'ends_at' => $to];
    }

    /**
     * The $nth weekday of each month (-1 is the last), from last month on:
     * the dates still to come, plus one from the last three weeks if any.
     *
     * @return list<CarbonImmutable>
     */
    public static function monthly(CarbonImmutable $today, int $weekday, int $nth): array
    {
        $days = [];
        $start = $today->startOfMonth()->subMonth();
        for ($m = 0; $m < self::MONTHS + 2; $m++) {
            $month = $start->addMonths($m);
            $day = $nth > 0
                ? $month->subDay()->next($weekday)->addWeeks($nth - 1)
                : $month->endOfMonth()->startOfDay()->addDay()->previous($weekday);
            if ($day->toDateString() >= $today->subWeeks(3)->toDateString()) {
                $days[] = $day->startOfDay();
            }
        }

        return array_slice($days, 0, self::MONTHS + ($days[0] < $today->startOfDay() ? 1 : 0));
    }

    /**
     * Creates the school's events.
     *
     * @param  list<array<string, mixed>>  $events
     * @param  Collection<string, Room>  $rooms  by name
     */
    public function create(array $events, Collection $rooms, CarbonImmutable $now): void
    {
        foreach ($events as $i => $spec) {
            $state = $spec['state'] ?? EventState::Published->value;
            $event = Event::query()->create([
                'name' => $spec['name'],
                'kind' => $spec['kind'],
                'state' => $state,
                'tagline' => $spec['tagline'] ?? null,
                'description' => $spec['description'] ?? null,
                'room_id' => isset($spec['room']) ? $rooms[$spec['room']]->id : null,
                'venue' => $spec['venue'] ?? null,
                'address' => $spec['address'] ?? null,
                'map_url' => $spec['map_url'] ?? null,
                'price' => $spec['price'] ?? null,
                'audience' => $spec['audience'] ?? null,
                'hosts' => $spec['hosts'] ?? null,
                'link_url' => $spec['link'][0] ?? null,
                'link_label' => $spec['link'][1] ?? null,
                'extra_url' => $spec['extra'][0] ?? null,
                'extra_label' => $spec['extra'][1] ?? null,
                // Published over the last weeks, the last ones a couple of days ago.
                'published_at' => $state === EventState::Draft->value ? null : $now->subDays(2 + 4 * (count($events) - $i)),
            ]);
            foreach ($spec['dates'] ?? [] as $date) {
                EventDate::query()->create($date + ['event_id' => $event->id]);
            }
        }
    }
}
