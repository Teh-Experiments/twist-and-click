<?php

namespace App\Models;

use App\Enums\EventKind;
use App\Enums\EventLinkLabel;
use App\Enums\EventState;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * A school event beyond the weekly classes: a social dance, a party, a
 * workshop, a festival. It has any number of dates, each of which can be
 * cancelled on its own; with none, students see "dates to be announced".
 * Sign-up happens on the school's own form or ticket page (link_url).
 */
#[Fillable([
    'name', 'kind', 'state', 'tagline', 'description', 'room_id', 'venue', 'address', 'map_url',
    'price', 'audience', 'hosts', 'link_url', 'link_label', 'extra_url', 'extra_label', 'published_at', 'created_by',
])]
#[Hidden(['created_by'])]
class Event extends Model
{
    protected function casts(): array
    {
        return [
            'kind' => EventKind::class,
            'state' => EventState::class,
            'link_label' => EventLinkLabel::class,
            'published_at' => 'immutable_datetime',
        ];
    }

    /** @return HasMany<EventDate, $this> */
    public function dates(): HasMany
    {
        return $this->hasMany(EventDate::class)->orderBy('starts_on')->orderBy('starts_at')->orderBy('id');
    }

    /** @return BelongsTo<Room, $this> */
    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /** @return HasOne<EventPoster, $this> */
    public function poster(): HasOne
    {
        return $this->hasOne(EventPoster::class);
    }

    /**
     * What students and teachers may see: published and cancelled events.
     *
     * @param  Builder<Event>  $query
     */
    public function scopeVisible(Builder $query): void
    {
        $query->whereIn('state', [EventState::Published->value, EventState::Cancelled->value]);
    }

    public function isVisible(): bool
    {
        return $this->state !== EventState::Draft;
    }

    public function isCancelled(): bool
    {
        return $this->state === EventState::Cancelled;
    }
}
