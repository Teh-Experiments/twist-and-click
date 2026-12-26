<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Support\Security\TwoFactor;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{
    /** For how many days after their account is made someone is new to the app. */
    private const NEW_DAYS = 30;

    public static $wrap = null;

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role->value,
            'locale' => $this->locale,
            // New to the app: a student's Home then says how it works.
            'is_new' => $this->created_at !== null && $this->created_at->isAfter(now()->subDays(self::NEW_DAYS)),
            // Two-step login with an authenticator app is on.
            'two_factor' => TwoFactor::enabled($this->resource),
            // They can turn it on: managers always, the rest when the school allows it.
            'two_factor_allowed' => TwoFactor::allowed($this->resource),
            // The school asks it of them and it is still off: nothing else opens until it is on.
            'two_factor_required' => TwoFactor::missing($this->resource),
        ];
    }
}
