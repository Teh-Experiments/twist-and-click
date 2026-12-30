<?php

namespace App\Http\Resources;

use App\Models\Enrolment;
use App\Support\Partners\Couples;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Enrolment
 *
 * @property Enrolment $resource
 */
class EnrolmentResource extends JsonResource
{
    /** What it reads to say all of it. */
    public const WITH = ['user', 'term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room'];

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        // A list attaches them first, with one query for all.
        if (! $this->relationLoaded('couple')) {
            app(Couples::class)->attach(collect([$this->resource]));
        }

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'dance_class_id' => $this->dance_class_id,
            'term_id' => $this->term_id,
            'role' => $this->role?->value,
            // Empty: from the start of the term, until its end.
            'starts_on' => $this->starts_on?->toDateString(),
            'ends_on' => $this->ends_on?->toDateString(),
            // The term's price option the student pays: theirs, or the default one. Empty when the term has no price.
            'price_unit' => $this->term->optionFor($this->price_unit)?->price_unit->value,
            /**
             * On the student's page: a bundle of the term is charged instead of what the class costs alone.
             *
             * @var bool
             */
            'bundled' => $this->whenHas('bundled'),
            // Who they dance with in this class now, or next; null when enrolled alone.
            'partner' => $this->couple ? [
                'couple_id' => $this->couple->id,
                'user_id' => $this->couple->partnerIdOf($this->user_id),
                'name' => $this->couple->partnerOf($this->user_id)->name,
            ] : null,
            'student' => $this->whenLoaded('user', fn () => [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'active' => $this->user->active,
            ]),
            'term' => $this->whenLoaded('term', fn () => [
                'id' => $this->term->id,
                'name' => $this->term->name,
                'starts_on' => $this->term->starts_on->toDateString(),
                'ends_on' => $this->term->ends_on->toDateString(),
            ]),
            'class' => $this->whenLoaded('danceClass', fn () => $this->relationLoaded('term')
                ? ClassSummary::in($this->danceClass, $this->term) : ClassSummary::of($this->danceClass)),
        ];
    }
}
