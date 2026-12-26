<?php

namespace App\Models;

use App\Enums\PriceUnit;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A term's price for a number of weekly classes taken together, for one
 * price option: "Regular", 2 classes a week, 95 a month. A bundle with
 * prices for several options is one row per option.
 */
#[Fillable(['term_id', 'name', 'classes', 'price_unit', 'price'])]
#[Hidden(['id', 'term_id', 'created_at', 'updated_at'])]
class TermBundle extends Model
{
    protected function casts(): array
    {
        return ['classes' => 'integer', 'price_unit' => PriceUnit::class, 'price' => 'float'];
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }
}
