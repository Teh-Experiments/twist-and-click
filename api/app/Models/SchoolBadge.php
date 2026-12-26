<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A badge of the school's own, which managers hand to students. */
#[Fillable(['name', 'description', 'icon', 'tone'])]
#[Hidden(['created_at', 'updated_at'])]
class SchoolBadge extends Model
{
    /** The pictures a school badge can have (icons of the app). */
    public const ICONS = ['star', 'heart', 'trophy', 'crown', 'rocket', 'spark', 'gift', 'cake', 'thumbs-up', 'flag', 'leaf', 'shield'];

    public const TONES = ['brand', 'peach', 'pink', 'mint', 'sky'];

    /** @return HasMany<SchoolBadgeAward, $this> */
    public function awards(): HasMany
    {
        return $this->hasMany(SchoolBadgeAward::class);
    }
}
