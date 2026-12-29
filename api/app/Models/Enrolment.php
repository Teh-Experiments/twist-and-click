<?php

namespace App\Models;

use App\Casts\PlainDate;
use App\Enums\DanceRole;
use App\Enums\PriceUnit;
use App\Enums\SessionStatus;
use App\Models\Concerns\RunsInTerm;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A student in a weekly class for one term, between two dates. An empty
 * starts_on means from the start of the term; an empty ends_on, until its end.
 *
 * @property-read ?ClassCouple $couple Set by Couples::attach(), not a real relation.
 */
#[Fillable(['user_id', 'dance_class_id', 'term_id', 'role', 'starts_on', 'ends_on', 'price_unit', 'from_waitlist'])]
#[Hidden(['created_at', 'updated_at', 'from_waitlist'])]
class Enrolment extends Model
{
    use RunsInTerm;

    protected function casts(): array
    {
        return [
            'role' => DanceRole::class,
            'starts_on' => PlainDate::class,
            'ends_on' => PlainDate::class,
            // The term's price option the student pays; null for its default.
            'price_unit' => PriceUnit::class,
            // A place given from a waiting list.
            'from_waitlist' => 'boolean',
        ];
    }

    /**
     * Those that say what the student does in a new term. A place given from a
     * waiting list does not: their other classes are still to be enrolled.
     *
     * @param  Builder<self>  $query
     */
    public function scopeRenewing(Builder $query): void
    {
        $query->where('from_waitlist', false);
    }

    /** Was a class held on a day it covers, before the given one? A cancelled date is none. */
    public function hadClassBefore(CarbonImmutable $day): bool
    {
        return ClassSession::query()
            ->where('dance_class_id', $this->dance_class_id)
            ->where('term_id', $this->term_id)
            ->where('date', '>=', $this->firstDay()->toDateString())
            ->where('date', '<', $day->toDateString())
            ->where('status', SessionStatus::Scheduled)
            ->exists();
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
}
