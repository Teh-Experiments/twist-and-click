<?php

namespace App\Models;

use App\Casts\PlainDate;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A goal the whole school (or one class) reaches together, such as "1,000
 * classes in January". Nobody is ranked: students see the total and their
 * own part of it.
 */
#[Fillable(['title', 'target', 'starts_on', 'ends_on', 'dance_class_id', 'created_by'])]
#[Hidden(['created_at', 'updated_at', 'created_by'])]
class Challenge extends Model
{
    protected function casts(): array
    {
        return ['target' => 'integer', 'starts_on' => PlainDate::class, 'ends_on' => PlainDate::class];
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }
}
