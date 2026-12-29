<?php

namespace App\Models;

use App\Casts\PlainDate;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A date of a weekly class that a change took away, in case it is put back: see RemovedDates. */
#[Fillable(['dance_class_id', 'date', 'cancelled'])]
class RemovedDate extends Model
{
    protected function casts(): array
    {
        return ['date' => PlainDate::class, 'cancelled' => 'boolean'];
    }

    /** @return HasMany<RemovedDateNotice, $this> */
    public function notices(): HasMany
    {
        return $this->hasMany(RemovedDateNotice::class);
    }
}
