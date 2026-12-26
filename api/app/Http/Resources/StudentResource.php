<?php

namespace App\Http\Resources;

use App\Models\StudentPause;
use App\Models\User;
use App\Support\Security\TwoFactor;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A student as managers see them.
 *
 * @mixin User
 */
class StudentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'locale' => $this->locale,
            'active' => $this->active,
            'invitation_pending' => $this->invited_at !== null,
            // No invitation has been sent, so they cannot log in yet.
            'never_invited' => $this->neverInvited(),
            'invited_at' => $this->invited_at?->toIso8601ZuluString(),
            'enrolments_count' => $this->whenCounted('enrolments'),
            // Absence notices in the list's term (the current one unless another is asked for).
            'absences_count' => $this->whenCounted('absences'),
            /**
             * The disciplines of their classes in the list's term, in the students list.
             *
             * @var list<int>
             */
            'discipline_ids' => $this->whenHas('discipline_ids'),
            /**
             * The levels of their classes in the list's term, the easiest first in each discipline.
             *
             * @var list<array{discipline_id: int, name: string}>
             */
            'class_levels' => $this->whenHas('class_levels'),
            /**
             * The role they last danced in each discipline, in the students list.
             *
             * @var list<array{discipline_id: int, role: 'leader'|'follower'|'both'}>
             */
            'roles' => $this->whenHas('roles'),
            /**
             * The disciplines they took until the end of the term before the list's one.
             *
             * @var list<int>
             */
            'previous_discipline_ids' => $this->whenHas('previous_discipline_ids'),
            'enrolments' => EnrolmentResource::collection($this->whenLoaded('enrolments')),
            // Injuries and long trips: dates their classes are not expected of them.
            'pauses' => $this->whenLoaded('pauses', fn () => $this->pauses->map(fn (StudentPause $p) => $p->toSummary())->values()),
            // They log in with a code from an app too; a manager can turn it off for them.
            'two_factor' => TwoFactor::enabled($this->resource),
            'reached_out_at' => $this->reached_out_at?->toIso8601ZuluString(),
        ];
    }
}
