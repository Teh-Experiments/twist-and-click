<?php

namespace App\Http\Resources;

use App\Models\PartnerRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A partner request as students see it. The one who asked only sees the
 * address they typed, and the partner's name once that person has accepted.
 *
 * @mixin PartnerRequest
 */
class PartnerRequestResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $mine = $this->user_id === $request->user()->id;

        return [
            'id' => $this->id,
            /** @var 'pending'|'accepted'|'declined'|'rejected'|'expired' */
            'status' => $this->resource->expired ? 'expired' : $this->status->value,
            'dance_class_id' => $this->dance_class_id,
            'term_id' => $this->term_id,
            'term' => ['id' => $this->term->id, 'name' => $this->term->name],
            'class' => ClassSummary::in($this->danceClass, $this->term),
            // Who asked, for the person asked.
            'from' => $mine ? null : $this->user->name,
            'partner_email' => $this->partner_email,
        ];
    }
}
