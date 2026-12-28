<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;

/** The most students one weekly class takes in one term, when it is not its room's capacity (see ClassLimits). */
#[Fillable(['term_id', 'dance_class_id', 'max_students'])]
#[Hidden(['created_at', 'updated_at'])]
class ClassLimit extends Model
{
    protected function casts(): array
    {
        return ['max_students' => 'integer'];
    }
}
