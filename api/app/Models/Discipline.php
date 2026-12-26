<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'partnered', 'active', 'colour'])]
#[Hidden(['created_at', 'updated_at'])]
class Discipline extends Model
{
    /** Defaults matching the database, so new models have them before a reload. */
    protected $attributes = ['partnered' => true, 'active' => true];

    protected function casts(): array
    {
        return ['partnered' => 'boolean', 'active' => 'boolean'];
    }

    /**
     * Levels from easiest to hardest.
     *
     * @return HasMany<Level, $this>
     */
    public function levels(): HasMany
    {
        return $this->hasMany(Level::class)->orderBy('position')->orderBy('id');
    }

    /** @return HasMany<DanceClass, $this> */
    public function classes(): HasMany
    {
        return $this->hasMany(DanceClass::class);
    }
}
