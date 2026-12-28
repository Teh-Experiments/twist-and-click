<?php

namespace App\Models;

use App\Casts\PlainDate;
use App\Enums\BoardCompany;
use App\Enums\BoardGoal;
use App\Enums\BoardKind;
use App\Enums\BoardTime;
use App\Enums\DanceRole;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A student looking for someone to enrol or practise with. It has nothing they wrote, only options they chose. */
#[Fillable(['user_id', 'kind', 'dance_class_id', 'term_id', 'discipline_id', 'level_id', 'company', 'role', 'weekdays', 'times', 'goals', 'until', 'closed_at'])]
#[Hidden(['updated_at'])]
class BoardPost extends Model
{
    protected function casts(): array
    {
        return [
            'kind' => BoardKind::class,
            'company' => BoardCompany::class,
            'role' => DanceRole::class,
            'weekdays' => 'array',
            'times' => 'array',
            'goals' => 'array',
            'until' => PlainDate::class,
            'closed_at' => 'immutable_datetime',
        ];
    }

    /** The style and level it is about: "Lindy hop Beginners", or only the style for any level. */
    public function title(): string
    {
        return $this->danceClass?->title() ?? trim($this->discipline?->name.' '.$this->level?->name);
    }

    /** @return list<int> from Monday, 1; none for any day */
    public function days(): array
    {
        return array_values($this->weekdays ?? []);
    }

    /** @return list<BoardTime> none for any time */
    public function partsOfDay(): array
    {
        return array_values(array_map(BoardTime::from(...), $this->times ?? []));
    }

    /** @return list<BoardGoal> */
    public function aims(): array
    {
        return array_values(array_map(BoardGoal::from(...), $this->goals ?? []));
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<DanceClass, $this> */
    public function danceClass(): BelongsTo
    {
        return $this->belongsTo(DanceClass::class);
    }

    /** @return BelongsTo<Term, $this> */
    public function term(): BelongsTo
    {
        return $this->belongsTo(Term::class);
    }

    /** @return BelongsTo<Discipline, $this> */
    public function discipline(): BelongsTo
    {
        return $this->belongsTo(Discipline::class);
    }

    /** @return BelongsTo<Level, $this> */
    public function level(): BelongsTo
    {
        return $this->belongsTo(Level::class);
    }

    /** @return HasMany<BoardInterest, $this> */
    public function interests(): HasMany
    {
        return $this->hasMany(BoardInterest::class)->orderBy('id');
    }
}
