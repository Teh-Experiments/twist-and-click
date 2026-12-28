<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

/** What a visitor pays in a term for coming to a single class: any of them, or the one in dance_class_id. */
#[Fillable(['term_id', 'dance_class_id', 'price'])]
#[Hidden(['created_at', 'updated_at'])]
class VisitPrice extends Model
{
    protected function casts(): array
    {
        return ['price' => 'float'];
    }
}
