<?php

namespace App\Models;

use App\Support\System\DataImage;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * An event's poster as a small data URL, apart from the event so lists do
 * not load the image. Served by EventController::poster with a fingerprint
 * in its address, so browsers keep it until it changes.
 */
#[Fillable(['event_id', 'image', 'fingerprint'])]
class EventPoster extends Model
{
    /** @return BelongsTo<Event, $this> */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * The image type and bytes, or null when the stored text is not an image.
     *
     * @return array{type: string, bytes: string}|null
     */
    public function decoded(): ?array
    {
        return DataImage::decode($this->image);
    }
}
