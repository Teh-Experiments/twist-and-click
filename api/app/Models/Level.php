<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['discipline_id', 'name', 'position'])]
#[Hidden(['created_at', 'updated_at'])]
class Level extends Model
{
    protected function casts(): array
    {
        return ['position' => 'integer'];
    }

    /** @return BelongsTo<Discipline, $this> */
    public function discipline(): BelongsTo
    {
        return $this->belongsTo(Discipline::class);
    }

    /** @return HasMany<DanceClass, $this> */
    public function classes(): HasMany
    {
        return $this->hasMany(DanceClass::class);
    }

    /** @return HasMany<ClassSession, $this> dates held at this level by a class that has another now */
    public function keptDates(): HasMany
    {
        return $this->hasMany(ClassSession::class, 'kept_level_id');
    }
}
