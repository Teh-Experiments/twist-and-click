<?php

namespace App\Http\Resources;

use App\Models\Setting;
use App\Support\Push\PushDevices;
use App\Support\Skins\SkinLibrary;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * The school's settings as managers edit them. The email account and the
 * system's switches are in SystemController.
 *
 * @mixin Setting
 */
class SettingsResource extends JsonResource
{
    public static $wrap = null;

    /**
     * @return array{
     *   school_name: string,
     *   timezone: string,
     *   locale: string,
     *   contact_phone: string|null,
     *   contact_email: string|null,
     *   absence_notice_hours: int,
     *   max_absences_per_term: int|null,
     *   recovery_days: int|null,
     *   open_spots_enabled: bool,
     *   open_spots_from: int,
     *   partner_requests_enabled: bool,
     *   waitlist_join_enabled: bool,
     *   bulletin_board_enabled: bool,
     *   currency: string,
     *   accent_color: string|null,
     *   skin: string,
     *   theme_lock: 'system'|'light'|'dark'|null,
     *   logo_url: string|null,
     *   achievements_enabled: bool,
     *   achievement_families_off: list<'showing_up'|'steady'|'team_player'|'exploring'|'growing'|'loyalty'>|null,
     *   recaps_enabled: bool,
     *   recap_days: int|null,
     *   recap_space_mb: int,
     *   two_factor_students: bool,
     *   two_factor_teachers: bool,
     *   two_factor_managers: bool,
     *   erase_former_after_years: int|null,
     *   push_enabled: bool,
     *   push_people: array{on: int, of: int}
     * }
     */
    public function toArray(Request $request): array
    {
        return [
            'school_name' => $this->school_name,
            'timezone' => $this->timezone,
            'locale' => $this->locale,
            'contact_phone' => $this->contact_phone,
            'contact_email' => $this->contact_email,
            'absence_notice_hours' => $this->absence_notice_hours,
            'max_absences_per_term' => $this->max_absences_per_term,
            'recovery_days' => $this->recovery_days,
            'open_spots_enabled' => $this->open_spots_enabled,
            'open_spots_from' => $this->open_spots_from,
            'partner_requests_enabled' => $this->partner_requests_enabled,
            'waitlist_join_enabled' => $this->waitlist_join_enabled,
            'bulletin_board_enabled' => $this->bulletin_board_enabled,
            'currency' => $this->currency,
            'accent_color' => $this->accent_color,
            'skin' => app(SkinLibrary::class)->worn($this->skin),
            'theme_lock' => $this->theme_lock,
            'logo_url' => $this->logoUrl(),
            'achievements_enabled' => $this->achievements_enabled,
            'achievement_families_off' => $this->achievement_families_off,
            'recaps_enabled' => $this->recaps_enabled,
            'recap_days' => $this->recap_days,
            'recap_space_mb' => $this->recap_space_mb,
            'two_factor_students' => $this->two_factor_students,
            'two_factor_teachers' => $this->two_factor_teachers,
            'two_factor_managers' => (bool) $this->two_factor_managers,
            'erase_former_after_years' => $this->erase_former_after_years,
            'push_enabled' => $this->push_enabled,
            'push_people' => PushDevices::people(),
        ];
    }
}
