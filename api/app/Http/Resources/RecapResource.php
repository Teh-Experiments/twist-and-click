<?php

namespace App\Http\Resources;

use App\Enums\SessionStatus;
use App\Models\SessionRecap;
use App\Support\Recaps\RecapAccess;
use App\Support\Recaps\RecapFiles;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The recap of a class date, a video, notes or both, with the class it is of.
 *
 * @mixin SessionRecap
 */
class RecapResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $session = $this->session;
        $zone = app(SessionScheduler::class)->timezone();
        $missing = $this->file !== null && ! app(RecapFiles::class)->exists($this->file);
        // Without one (only notes, or no longer kept) everything about the video is null.
        $video = ! $missing && app(RecapAccess::class)->showsVideo($this->resource);

        return [
            'id' => $this->id,
            'session_id' => $session->id,
            'date' => $session->date->toDateString(),
            'start' => $session->starts_at->setTimezone($zone)->format('H:i'),
            'end' => $session->ends_at->setTimezone($zone)->format('H:i'),
            'class' => ClassSummary::on($session),
            // Called off after somebody wrote its notes.
            'cancelled' => $session->status === SessionStatus::Cancelled,
            'note' => $this->note,
            'author' => $this->author?->name,
            'size' => $this->size,
            'duration_seconds' => $video ? $this->duration_seconds : null,
            'published_at' => $this->published_at?->toIso8601ZuluString(),
            /** @var string|null */
            'last_day' => $video ? RecapAccess::lastDay($session)?->toDateString() : null,
            'video_url' => $video ? "api/recaps/{$this->id}/video" : null,
            'poster_url' => $video && $this->poster ? "api/recaps/{$this->id}/poster?v={$this->poster->fingerprint}" : null,
            'file_missing' => $missing,
        ];
    }
}
