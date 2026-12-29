<?php

namespace App\Models;

use App\Enums\PartnerRequestStatus;
use App\Enums\Role;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student asking to be linked with a partner in one of their classes, by the partner's email. */
#[Fillable(['user_id', 'dance_class_id', 'term_id', 'partner_email', 'partner_id', 'status', 'dismissed'])]
#[Hidden(['updated_at'])]
class PartnerRequest extends Model
{
    protected $attributes = ['status' => 'pending', 'dismissed' => false];

    /** Its term ended before everybody answered (see PartnerRequests::sentBy). Not saved. */
    public bool $expired = false;

    protected function casts(): array
    {
        return ['status' => PartnerRequestStatus::class, 'dismissed' => 'boolean'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function partner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'partner_id');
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

    /** The active student it is for, if the address is one's. */
    public function askedOf(): ?User
    {
        return $this->partner_id !== null
            ? $this->partner
            : User::query()->whereRaw('lower(email) = ?', [$this->partner_email])->where('role', Role::Student->value)->where('active', true)->first();
    }

    /**
     * Still waiting for someone's answer.
     *
     * @param  Builder<self>  $query
     */
    public function scopeOpen(Builder $query): void
    {
        $query->whereIn('status', array_column(PartnerRequestStatus::open(), 'value'));
    }
}
