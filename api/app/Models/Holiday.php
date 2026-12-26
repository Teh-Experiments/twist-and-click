<?php

namespace App\Models;

use App\Casts\PlainDate;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'starts_on', 'ends_on'])]
#[Hidden(['created_at', 'updated_at'])]
class Holiday extends Model
{
    /**
     * The class dates it cancelled.
     *
     * @return HasMany<ClassSession, $this>
     */
    public function sessions(): HasMany
    {
        return $this->hasMany(ClassSession::class);
    }

    protected function casts(): array
    {
        return [
            'starts_on' => PlainDate::class,
            'ends_on' => PlainDate::class,
        ];
    }
}
