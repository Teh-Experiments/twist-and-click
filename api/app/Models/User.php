<?php

namespace App\Models;

use App\Casts\Secret;
use App\Casts\SecretList;
use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Enums\TeacherScope;
use App\Notifications\PasswordReset;
use App\Support\Demo\DemoSchool;
use App\Support\Mail\Outbox;
use App\Support\Privacy\ErasePerson;
use App\Support\Push\PushDevices;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;

#[Fillable(['name', 'email', 'phone', 'password', 'role', 'active', 'locale', 'teacher_scope'])]
#[Hidden(['password', 'remember_token', 'calendar_token', 'calendar_secret', 'two_factor_secret', 'two_factor_recovery_codes', 'pivot'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Someone whose data was deleted is called so in the reader's language.
     *
     * @return Attribute<string, never>
     */
    protected function name(): Attribute
    {
        return Attribute::get(fn (?string $value) => ErasePerson::shown((string) $value));
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'invited_at' => 'datetime',
            'erased_at' => 'immutable_datetime',
            'password' => 'hashed',
            'role' => Role::class,
            'teacher_scope' => TeacherScope::class,
            'active' => 'boolean',
            'calendar_secret' => Secret::class,
            'two_factor_secret' => Secret::class,
            'two_factor_recovery_codes' => SecretList::class,
            'two_factor_confirmed_at' => 'datetime',
            'hide_achievements' => 'boolean',
            'pinned_badges' => 'array',
            'achievements_checked_at' => 'immutable_datetime',
            'weeks_in_a_row' => 'integer',
            'reached_out_at' => 'immutable_datetime',
            'events_seen_at' => 'immutable_datetime',
            'recaps_seen_at' => 'immutable_datetime',
            'event_emails' => 'boolean',
            'calendar_events' => 'boolean',
            'partner_emails' => 'boolean',
            'notice_choices' => 'array',
            'notices_seen_at' => 'immutable_datetime',
        ];
    }

    /**
     * Holds these accounts until the transaction ends, so that two requests
     * about the same student wait for each other. Always in the same order,
     * or two requests with the same pair would block each other for good.
     *
     * @return Collection<int, User> by id
     */
    public static function lock(int ...$ids): Collection
    {
        return self::query()->whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');
    }

    protected static function booted(): void
    {
        // A deactivated account's calendar link stops for good: reactivating
        // the account does not bring an old, maybe leaked, link back.
        static::saving(function (User $user) {
            if ($user->isDirty('active') && ! $user->active) {
                $user->forgetCalendarLink();
                PushDevices::forget($user);
            }
        });
        // Students ask for a partner by email address. The requests this one
        // has are theirs whatever address they use from now on.
        static::updated(function (User $user) {
            if ($user->wasChanged('email')) {
                PartnerRequest::query()->whereNull('partner_id')
                    ->where('partner_email', mb_strtolower((string) $user->getPrevious()['email']))
                    ->update(['partner_id' => $user->id]);
            }
            // The links to choose a password go by email address: with a new
            // password or address, one sent before must open nothing, least of
            // all the account of whoever has that address next.
            if ($user->wasChanged(['email', 'password'])) {
                foreach (config('auth.passwords') as ['table' => $table]) {
                    DB::table($table)->whereIn('email', [$user->email, $user->getPrevious()['email'] ?? $user->email])->delete();
                }
            }
        });
    }

    /**
     * Nobody has sent this person a link to create their password, so they
     * cannot log in. (Creating one sets a remember token; the people of the
     * example school need no invitation.)
     */
    public function neverInvited(): bool
    {
        return $this->invited_at === null && $this->remember_token === null
            && ! str_ends_with($this->email, '@'.DemoSchool::EMAIL_DOMAIN);
    }

    /** The calendar link stops working; the student can ask for a new one. */
    public function forgetCalendarLink(): void
    {
        $this->forceFill(['calendar_token' => null, 'calendar_secret' => null]);
    }

    /**
     * The reset link goes through the outbox like every other email, so the
     * school's hourly limit applies, and it is dropped once the link expires.
     */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        app(Outbox::class)->add(
            $this,
            new PasswordReset($token),
            'password_reset',
            now()->addMinutes((int) config('auth.passwords.users.expire', 60)),
        );
    }

    /** @return HasMany<Enrolment, $this> */
    public function enrolments(): HasMany
    {
        return $this->hasMany(Enrolment::class);
    }

    /** @return HasMany<Absence, $this> */
    public function absences(): HasMany
    {
        return $this->hasMany(Absence::class);
    }

    /** @return HasMany<RecoveryUse, $this> */
    public function recoveryUses(): HasMany
    {
        return $this->hasMany(RecoveryUse::class);
    }

    /** @return HasMany<Achievement, $this> */
    public function achievements(): HasMany
    {
        return $this->hasMany(Achievement::class);
    }

    /** @return HasMany<SchoolBadgeAward, $this> */
    public function schoolBadgeAwards(): HasMany
    {
        return $this->hasMany(SchoolBadgeAward::class);
    }

    /** @return HasMany<StudentPause, $this> */
    public function pauses(): HasMany
    {
        return $this->hasMany(StudentPause::class);
    }

    /** @return HasMany<PushDevice, $this> the phones and computers where they turned notifications on, as far as is known */
    public function pushDevices(): HasMany
    {
        return $this->hasMany(PushDevice::class)->whereNull('gone_at');
    }

    /** @return HasMany<SpotClaim, $this> */
    public function spotClaims(): HasMany
    {
        return $this->hasMany(SpotClaim::class);
    }

    /**
     * The weekly classes a teacher teaches.
     *
     * @return BelongsToMany<DanceClass, $this>
     */
    public function taughtClasses(): BelongsToMany
    {
        return $this->belongsToMany(DanceClass::class, 'class_teacher');
    }

    /**
     * The dates to come they take over from a class's usual teachers.
     *
     * @return BelongsToMany<ClassSession, $this>
     */
    public function covers(): BelongsToMany
    {
        return $this->belongsToMany(ClassSession::class, 'class_session_teacher')
            ->where('class_sessions.starts_at', '>', now())
            ->where('class_sessions.status', SessionStatus::Scheduled->value)
            ->orderBy('class_sessions.starts_at');
    }

    public function isManager(): bool
    {
        return $this->role === Role::Manager;
    }

    public function isTeacher(): bool
    {
        return $this->role === Role::Teacher;
    }

    public function isStudent(): bool
    {
        return $this->role === Role::Student;
    }

    /**
     * Has this role and is still someone: once their data is deleted, an
     * account has no page and takes nothing new about them.
     */
    public function hasRole(Role $role): bool
    {
        return $this->role === $role && $this->erased_at === null;
    }
}
