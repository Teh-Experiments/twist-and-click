<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'capacity', 'active'])]
#[Hidden(['created_at', 'updated_at'])]
class Room extends Model
{
    /** Defaults matching the database, so new models have them before a reload. */
    protected $attributes = ['active' => true];

    protected function casts(): array
    {
        return ['capacity' => 'integer', 'active' => 'boolean'];
    }

    /** @return HasMany<DanceClass, $this> */
    public function classes(): HasMany
    {
        return $this->hasMany(DanceClass::class);
    }
}
