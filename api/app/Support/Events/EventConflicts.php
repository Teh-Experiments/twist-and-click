<?php

namespace App\Support\Events;

use App\Enums\EventState;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\EventDate;
use App\Models\Holiday;
use App\Models\Setting;
use Carbon\CarbonImmutable;

/**
 * What an event's dates run into, for a warning on the manager's form:
 * classes and other events in the same room at the same time, and school holidays. Nothing
 * here stops the event from being saved; the manager decides.
 */
class EventConflicts
{
    /**
     * @param  list<array{starts_on: string, ends_on?: string|null, starts_at?: string|null, ends_at?: string|null}>  $dates
     * @param  int|null  $except  the event being edited, which does not run into itself
     * @return list<array{date: string, kind: string, name: string, session_id?: int}>
     */
    public function find(?int $roomId, array $dates, ?int $except = null): array
    {
        $tz = Setting::loaded()->timezone ?? config('app.timezone');
        $found = [];
        foreach ($dates as $d) {
            $first = $d['starts_on'];
            $last = $d['ends_on'] ?? $first;
            foreach (Holiday::query()->where('starts_on', '<=', $last)->where('ends_on', '>=', $first)->get() as $h) {
                $found[] = ['date' => $first, 'kind' => 'holiday', 'name' => $h->name];
            }
            if ($roomId === null) {
                continue;
            }
            [$from, $to] = $this->span($d, $tz);
            $sessions = ClassSession::query()->with(['danceClass.discipline', 'danceClass.level'])
                ->where('status', SessionStatus::Scheduled->value)
                ->where(fn ($q) => $q->where('room_id', $roomId)
                    ->orWhere(fn ($w) => $w->whereNull('room_id')->whereHas('danceClass', fn ($c) => $c->where('room_id', $roomId))))
                ->where('starts_at', '<', $to->utc())->where('ends_at', '>', $from->utc())
                ->orderBy('starts_at')->get();
            foreach ($sessions as $s) {
                $found[] = [
                    'date' => $s->date->toDateString(),
                    'kind' => 'class',
                    'name' => $s->danceClass->title().' '.$s->starts_at->setTimezone($tz)->format('H:i'),
                    'session_id' => $s->id,
                ];
            }
            foreach ($this->events($roomId, $from, $to, $tz, $except) as $other) {
                $found[] = ['date' => $first, 'kind' => 'event', 'name' => $other];
            }
        }

        return $found;
    }

    /**
     * The other events in the room between two moments, drafts included, by name and time.
     *
     * @return list<string>
     */
    private function events(int $roomId, CarbonImmutable $from, CarbonImmutable $to, string $tz, ?int $except): array
    {
        // Dates are kept as the school's days: one day more at each end, for those that end after midnight.
        $near = EventDate::query()->with('event')->where('cancelled', false)
            ->where('starts_on', '<=', $to->addDay()->toDateString())
            ->where(fn ($q) => $q->where('starts_on', '>=', $from->subDay()->toDateString())->orWhere('ends_on', '>=', $from->subDay()->toDateString()))
            ->whereHas('event', fn ($q) => $q->where('room_id', $roomId)->where('state', '!=', EventState::Cancelled->value)->whereKeyNot($except ?? 0))
            ->orderBy('starts_on')->orderBy('id')->get();
        $names = [];
        foreach ($near as $date) {
            [$starts, $ends] = $this->taken($date, $tz);
            if ($starts < $to && $ends > $from) {
                $names[] = trim($date->event->name.' '.($date->starts_at === null ? '' : $starts->format('H:i')));
            }
        }

        return $names;
    }

    /**
     * From when to when the date takes the room; a whole day without times.
     *
     * @param  array{starts_on: string, ends_on?: string|null, starts_at?: string|null, ends_at?: string|null}  $d
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    private function span(array $d, string $tz): array
    {
        return $this->taken(new EventDate($d), $tz);
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private function taken(EventDate $date, string $tz): array
    {
        return $date->instants($tz) ?? [
            CarbonImmutable::parse($date->starts_on->toDateString(), $tz)->startOfDay(),
            CarbonImmutable::parse($date->lastDay(), $tz)->endOfDay(),
        ];
    }
}
