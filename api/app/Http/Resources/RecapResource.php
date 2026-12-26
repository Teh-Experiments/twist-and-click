<?php

namespace App\Http\Resources;

use App\Models\SessionRecap;
use App\Support\Recaps\RecapAccess;
use App\Support\Recaps\RecapFiles;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A class recap video, with the class it is of.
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

        return [
            'id' => $this->id,
            'session_id' => $session->id,
            'date' => $session->date->toDateString(),
            'start' => $session->starts_at->setTimezone($zone)->format('H:i'),
            'end' => $session->ends_at->setTimezone($zone)->format('H:i'),
            'class' => ClassSummary::on($session),
            'note' => $this->note,
            'author' => $this->author?->name,
            'size' => $this->size,
            'duration_seconds' => $this->duration_seconds,
            'published_at' => $this->published_at?->toIso8601ZuluString(),
            /** @var string|null */
            'last_day' => RecapAccess::lastDay($session)?->toDateString(),
            'video_url' => "api/recaps/{$this->id}/video",
            'poster_url' => $this->poster ? "api/recaps/{$this->id}/poster?v={$this->poster->fingerprint}" : null,
            'file_missing' => ! app(RecapFiles::class)->exists($this->file),
        ];
    }
}
