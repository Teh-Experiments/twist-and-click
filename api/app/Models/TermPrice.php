<?php

namespace App\Models;

use App\Enums\PriceUnit;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

/** One price a term offers for a weekly class, such as 50 a month or 140 a quarter, and what a couple pays for it together, if less. */
#[Fillable(['term_id', 'price_unit', 'price', 'couple_price'])]
#[Hidden(['id', 'term_id', 'created_at', 'updated_at'])]
class TermPrice extends Model
{
    protected function casts(): array
    {
        return ['price_unit' => PriceUnit::class, 'price' => 'float', 'couple_price' => 'float'];
    }
}
