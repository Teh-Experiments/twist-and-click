<?php

namespace App\Support\Events;

use App\Enums\EventKind;
use App\Enums\EventLinkLabel;
use App\Enums\EventState;
use App\Models\Event;
use App\Models\EventDate;
use App\Models\EventPoster;
use App\Models\User;
use App\Rules\EndsThatNight;
use App\Rules\ReadableImage;
use App\Support\Demo\DemoMode;
use App\Support\Security\Audit;
use App\Support\System\DataImage;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Saves an event from the manager's form: its fields, its dates (added,
 * changed and taken away in one go), its poster, and the activity log
 * entry when it is published or cancelled. Says what changed, so the
 * caller can tell students when the manager asked for it.
 */
class EventWriter
{
    /** "HH:MM", 00:00 to 23:59. */
    private const TIME = 'regex:/^([01]\d|2[0-3]):[0-5]\d$/';

    /** @return array<string, mixed> */
    public function validated(Request $request, bool $new = true): array
    {
        $url = ['nullable', 'string', 'max:500', 'url:http,https'];

        return DemoMode::withoutPoster($request->validate([
            // What is not sent stays as it is: another manager may have just changed it.
            'name' => [$new ? 'required' : 'filled', 'string', 'max:120'],
            'kind' => [$new ? 'required' : 'filled', Rule::enum(EventKind::class)],
            'state' => [$new ? 'required' : 'sometimes', Rule::enum(EventState::class)],
            'tagline' => ['nullable', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:5000'],
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'venue' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:200'],
            'map_url' => $url,
            'price' => ['nullable', 'string', 'max:120'],
            'audience' => ['nullable', 'string', 'max:120'],
            'hosts' => ['nullable', 'string', 'max:160'],
            'link_url' => $url,
            'link_label' => ['nullable', Rule::enum(EventLinkLabel::class)],
            'extra_url' => $url,
            'extra_label' => ['nullable', 'string', 'max:60', 'required_with:extra_url'],
            // A WebP, JPEG or PNG data URL the browser shrank (about 300 KB); null takes it away.
            'poster' => ['bail', 'sometimes', 'nullable', 'string', 'max:600000', DataImage::RULE, new ReadableImage],
            'dates' => [$new ? 'present' : 'sometimes', 'array', 'max:100'],
            'dates.*.id' => ['nullable', 'integer'],
            'dates.*.starts_on' => ['required', 'date_format:Y-m-d'],
            'dates.*.ends_on' => ['nullable', 'date_format:Y-m-d', 'after:dates.*.starts_on'],
            'dates.*.starts_at' => ['nullable', 'string', self::TIME],
            'dates.*.ends_at' => ['nullable', 'string', self::TIME, 'required_with:dates.*.starts_at', new EndsThatNight],
            'dates.*.note' => ['nullable', 'string', 'max:80'],
            'dates.*.cancelled' => ['sometimes', 'boolean'],
            // Email the students about it (published, cancelled or dates changed).
            'notify' => ['sometimes', 'boolean'],
        ]));
    }

    /**
     * Creates or updates the event and says what students would want to
     * hear about: "published", "cancelled", "changed" (its dates, while
     * published) or null.
     *
     * @param  array<string, mixed>  $data
     */
    public function save(Event $event, array $data, User $by): ?string
    {
        [$wasState, $datesBefore] = DB::transaction(function () use ($event, $data, $by) {
            // As it is once nobody else is saving it: published from two pages at once, it is announced once.
            if ($event->exists) {
                Event::query()->whereKey($event->id)->lockForUpdate()->firstOrFail();
                $event->refresh();
            }
            $before = $event->exists ? [$event->state, $this->datesKey($event)] : [null, null];
            $fields = collect($data)->except(['poster', 'dates', 'notify'])->all();
            // A button always has its words; without a link there is no button.
            $fields += ['link_url' => $event->link_url, 'link_label' => $event->link_label?->value];
            $fields['link_label'] = empty($fields['link_url']) ? null : ($fields['link_label'] ?? EventLinkLabel::Info->value);
            $event->fill($fields);
            if (! $event->exists) {
                $event->created_by = $by->id;
            }
            if ($event->state !== EventState::Draft && $event->published_at === null) {
                $event->published_at = CarbonImmutable::now();
            }
            $event->save();
            if (array_key_exists('dates', $data)) {
                $this->syncDates($event, $data['dates']);
            }
            if (array_key_exists('poster', $data)) {
                $this->setPoster($event, $data['poster']);
            }

            return $before;
        }, attempts: $event->exists ? 3 : 1);

        $state = $event->state;
        if ($state !== $wasState && $state !== EventState::Draft) {
            Audit::record($state === EventState::Published ? 'event_published' : 'event_cancelled', $by, $event->name);
        }
        if ($state === EventState::Cancelled) {
            return $wasState === EventState::Cancelled ? null : ($wasState === EventState::Published ? 'cancelled' : null);
        }
        if ($state === EventState::Published) {
            if ($wasState !== EventState::Published) {
                return 'published';
            }

            return $datesBefore !== $this->datesKey($event->refresh()) ? 'changed' : null;
        }

        return null;
    }

    /**
     * Keeps the dates the form still lists (by id), adds the new ones and
     * takes away the rest.
     *
     * @param  list<array<string, mixed>>  $dates
     */
    private function syncDates(Event $event, array $dates): void
    {
        $keep = [];
        foreach ($dates as $d) {
            $values = [
                'starts_on' => $d['starts_on'],
                'ends_on' => $d['ends_on'] ?? null,
                'starts_at' => $d['starts_at'] ?? null,
                'ends_at' => empty($d['starts_at']) ? null : ($d['ends_at'] ?? null),
                'note' => $d['note'] ?? null,
                'cancelled' => (bool) ($d['cancelled'] ?? false),
            ];
            $row = empty($d['id']) ? null : EventDate::query()->where('event_id', $event->id)->find((int) $d['id']);
            if ($row) {
                $row->update($values);
            } else {
                $row = EventDate::query()->create($values + ['event_id' => $event->id]);
            }
            $keep[] = $row->id;
        }
        EventDate::query()->where('event_id', $event->id)->whereNotIn('id', $keep)->delete();
        $event->unsetRelation('dates');
    }

    private function setPoster(Event $event, ?string $image): void
    {
        if ($image === null) {
            EventPoster::query()->where('event_id', $event->id)->delete();
        } else {
            EventPoster::query()->updateOrCreate(['event_id' => $event->id], ['image' => $image, 'fingerprint' => DataImage::fingerprint($image)]);
        }
        $event->unsetRelation('poster');
    }

    /** The event's dates in one string, to tell whether they changed. */
    private function datesKey(Event $event): string
    {
        return $event->dates()->get()
            ->map(fn (EventDate $d) => implode('|', [$d->starts_on->toDateString(), $d->ends_on?->toDateString(), $d->starts_at, $d->ends_at, (int) $d->cancelled]))
            ->implode(';');
    }

    /** A copy to run again: same text, place and poster, no dates, as a draft. */
    public function duplicate(Event $event, User $by): Event
    {
        return DB::transaction(function () use ($event, $by) {
            $copy = $event->replicate(['published_at', 'created_by']);
            $copy->fill(['state' => EventState::Draft, 'created_by' => $by->id])->save();
            $poster = EventPoster::query()->where('event_id', $event->id)->first();
            if ($poster) {
                EventPoster::query()->create(['event_id' => $copy->id, 'image' => $poster->image, 'fingerprint' => $poster->fingerprint]);
            }

            return $copy;
        }, attempts: 3);
    }
}
