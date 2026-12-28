<?php

namespace App\Models;

use App\Casts\Secret;
use App\Support\System\DataImage;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\ModelNotFoundException;

/**
 * School-wide configuration, stored as a single row.
 *
 * @property 'system'|'light'|'dark'|null $theme_lock
 * @property list<'showing_up'|'steady'|'team_player'|'exploring'|'growing'|'loyalty'>|null $achievement_families_off
 */
#[Fillable([
    'school_name', 'timezone', 'locale', 'absence_notice_hours', 'open_spots_enabled', 'open_spots_from', 'max_absences_per_term', 'recovery_days', 'demo_data',
    'mail_host', 'mail_port', 'mail_username', 'mail_password', 'mail_from_address', 'mail_from_name', 'mail_hourly_limit', 'mail_daily_limit', 'mail_tested_at',
    'force_https', 'update_check', 'accent_color', 'skin', 'theme_lock', 'logo', 'currency', 'achievements_enabled', 'achievement_families_off',
    'recaps_enabled', 'recap_days', 'recap_space_mb', 'contact_phone', 'contact_email', 'source_url',
    'partner_requests_enabled', 'bulletin_board_enabled', 'two_factor_students', 'two_factor_teachers', 'two_factor_managers', 'erase_former_after_years', 'push_enabled',
    'waitlist_join_enabled',
])]
#[Hidden([
    'demo_data', 'mail_host', 'mail_port', 'mail_username', 'mail_password', 'mail_from_address', 'mail_from_name', 'mail_hourly_limit', 'mail_daily_limit', 'mail_tested_at',
    'force_https', 'update_check', 'logo', 'source_url', 'push_public_key', 'push_private_key',
])]
class Setting extends Model
{
    private static ?self $loaded = null;

    protected $attributes = ['absence_notice_hours' => 4, 'open_spots_enabled' => true, 'open_spots_from' => 1, 'partner_requests_enabled' => true, 'bulletin_board_enabled' => true, 'mail_hourly_limit' => 100, 'update_check' => true, 'currency' => 'EUR', 'achievements_enabled' => true, 'skin' => 'escenario', 'push_enabled' => true, 'waitlist_join_enabled' => true];

    protected function casts(): array
    {
        return [
            'absence_notice_hours' => 'integer',
            'open_spots_enabled' => 'boolean',
            'open_spots_from' => 'integer',
            'partner_requests_enabled' => 'boolean',
            'waitlist_join_enabled' => 'boolean',
            'bulletin_board_enabled' => 'boolean',
            'max_absences_per_term' => 'integer',
            'recovery_days' => 'integer',
            'demo_data' => 'array',
            'mail_port' => 'integer',
            'mail_hourly_limit' => 'integer',
            'mail_daily_limit' => 'integer',
            'mail_tested_at' => 'immutable_datetime',
            'force_https' => 'boolean',
            'update_check' => 'boolean',
            'mail_password' => Secret::class,
            'achievements_enabled' => 'boolean',
            'achievement_families_off' => 'array',
            'recaps_enabled' => 'boolean',
            'recap_days' => 'integer',
            'recap_space_mb' => 'integer',
            'two_factor_students' => 'boolean',
            'two_factor_teachers' => 'boolean',
            'two_factor_managers' => 'boolean',
            'erase_former_after_years' => 'integer',
            'push_enabled' => 'boolean',
            'push_private_key' => Secret::class,
        ];
    }

    /**
     * Address of the logo, with a fingerprint so browsers can keep it cached
     * until it changes. Null when the school has no logo.
     */
    public function logoUrl(): ?string
    {
        return $this->logo ? 'api/school/logo?v='.DataImage::fingerprint($this->logo) : null;
    }

    /**
     * The logo's image type and bytes, or null.
     *
     * @return array{type: string, bytes: string}|null
     */
    public function logoImage(): ?array
    {
        return $this->logo ? DataImage::decode($this->logo) : null;
    }

    /**
     * Address of the app's source code: the school's own when it publishes
     * a changed version, or the one that comes with this version. Null when there is neither, and then no link is shown.
     */
    public function sourceUrl(): ?string
    {
        return $this->source_url ?: (config('dance.source_url') ?: null);
    }

    /**
     * The settings row, or null before the app is installed. Read once per
     * request: many places ask for one setting or another. Saving or deleting
     * the row reads it again; writes that skip the model call forget().
     */
    public static function loaded(): ?self
    {
        return self::$loaded ??= static::query()->first();
    }

    /** The school's name, or the app's before it is installed. */
    public static function schoolName(): string
    {
        return (string) (self::loaded()?->school_name ?: config('app.name'));
    }

    public static function current(): self
    {
        return static::loaded() ?? throw (new ModelNotFoundException)->setModel(static::class);
    }

    public static function forget(): void
    {
        self::$loaded = null;
    }

    protected static function booted(): void
    {
        static::saved(fn () => static::forget());
        static::deleted(fn () => static::forget());
    }
}
