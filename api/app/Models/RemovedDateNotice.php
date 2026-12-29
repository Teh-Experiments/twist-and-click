<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/** That a teacher could not teach a date taken away since, or a student could not come. */
#[Fillable(['user_id', 'teaches', 'note', 'handled_at', 'noticed_at', 'late', 'recorded_by'])]
class RemovedDateNotice extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return ['teaches' => 'boolean', 'late' => 'boolean', 'handled_at' => 'immutable_datetime', 'noticed_at' => 'immutable_datetime'];
    }
}
