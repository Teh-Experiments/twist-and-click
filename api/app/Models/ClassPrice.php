<?php

namespace App\Models;

use App\Enums\PriceUnit;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** What one weekly class costs in one term for one price option, when it is not the term's price; and what a couple pays for it together, if less. */
#[Fillable(['term_id', 'dance_class_id', 'price_unit', 'price', 'couple_price'])]
#[Hidden(['created_at', 'updated_at'])]
class ClassPrice extends Model
{
    protected function casts(): array
    {
        return ['price' => 'float', 'couple_price' => 'float', 'price_unit' => PriceUnit::class];
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }
}
