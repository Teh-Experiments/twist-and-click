<?php

namespace App\Http\Resources;

use App\Enums\TeacherScope;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\User;
use App\Support\Security\TwoFactor;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A teacher as managers edit them, with their weekly classes.
 *
 * @mixin User
 */
class TeacherResource extends JsonResource
{
    /**
     * What it reads: the classes, in the order of the week.
     *
     * @return array<string, Closure>
     */
    public static function relations(): array
    {
        return ['taughtClasses' => fn ($q) => $q->with(['discipline', 'level'])->orderBy('weekday')->orderBy('starts_at'), 'covers' => fn ($q) => $q];
    }

    /**
     * @return array{
     *   id: int,
     *   name: string,
     *   email: string,
     *   phone: string|null,
     *   locale: string|null,
     *   active: bool,
     *   teacher_scope: 'all'|'assigned',
     *   invitation_pending: bool,
     *   never_invited: bool,
     *   two_factor: bool,
     *   classes: list<array{id: int, weekday: int, starts_at: string, name: string, active: bool}>,
     *   covers: list<string>
     * }
     */
    public function toArray(Request $request): array
    {
        $this->loadMissing(self::relations());

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'locale' => $this->locale,
            'active' => $this->active,
            'teacher_scope' => ($this->teacher_scope ?? TeacherScope::Assigned)->value,
            'invitation_pending' => $this->invited_at !== null,
            // The invitation could not be sent, or was left for later: they cannot log in yet.
            'never_invited' => $this->neverInvited(),
            // They log in with a code from an app too; a manager can turn it off for them.
            'two_factor' => TwoFactor::enabled($this->resource),
            'classes' => $this->taughtClasses->map(fn (DanceClass $c) => [
                'id' => $c->id,
                'weekday' => $c->weekday,
                'starts_at' => $c->starts_at,
                'name' => $c->title(' · '),
                'active' => $c->active,
            ])->values()->all(),
            // The days they take over a class from its usual teachers, which go back to them if they leave.
            'covers' => $this->covers->map(fn (ClassSession $s) => $s->date->toDateString())->values()->all(),
        ];
    }
}
