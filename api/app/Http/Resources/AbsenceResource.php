<?php

namespace App\Http\Resources;

use App\Models\Absence;
use App\Support\Attendance\Absences;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An absence notice, with its session when loaded.
 *
 * @mixin Absence
 */
class AbsenceResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'late' => $this->late,
            /**
             * They gave no notice: the teacher marked afterwards that they didn't come.
             *
             * @var bool
             */
            'no_show' => $this->whenLoaded('session', fn () => $this->resource->isNoShow($this->session)),
            /**
             * In a list: they were on a pause that day, so the notice counts for nothing.
             *
             * @var bool
             */
            'paused' => $this->whenHas('paused'),
            'by_manager' => $this->recorded_by !== null && $this->recorded_by !== $this->user_id,
            'session' => $this->whenLoaded('session', fn () => new SessionResource($this->session)),
            /**
             * After this a notice is late, and stays.
             *
             * @var string
             */
            'deadline' => $this->whenLoaded('session', fn () => app(Absences::class)->deadline($this->session)->toIso8601ZuluString()),
            /** @var bool */
            'can_withdraw' => $this->whenLoaded('session', fn () => app(Absences::class)->canWithdraw($this->resource, $this->session)),
            /**
             * Why the student can't withdraw it themselves.
             *
             * @var 'school'|'deadline'|'recovery'|null
             */
            'kept_because' => $this->whenLoaded('session', fn () => app(Absences::class)->keptBecause($this->resource, $this->session)),
        ];
    }
}
