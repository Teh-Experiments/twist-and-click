<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Http\Resources\SettingsResource;
use App\Models\Setting;
use App\Rules\ReadableImage;
use App\Support\Achievements\Catalogue;
use App\Support\Demo\DemoMode;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\TimetableLock;
use App\Support\Security\TwoFactor;
use App\Support\Skins\SkinLibrary;
use App\Support\Skins\SkinManifest;
use App\Support\System\DataImage;
use App\Support\System\Languages;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SettingsController extends Controller
{
    public function __construct(private readonly SkinLibrary $skins) {}

    public function show(): SettingsResource
    {
        return new SettingsResource(Setting::current());
    }

    /** Changes only what is sent: each section of the settings saves its own part. */
    public function update(Request $request, SessionScheduler $scheduler): SettingsResource
    {
        $data = $request->validate([
            'school_name' => ['sometimes', 'required', 'string', 'max:120'],
            'timezone' => ['sometimes', 'required', 'timezone:all'],
            'locale' => ['sometimes', 'required', Rule::in(Languages::ALL)],
            'absence_notice_hours' => ['sometimes', 'integer', 'min:2', 'max:24'],
            'open_spots_enabled' => ['sometimes', 'boolean'],
            // How many leaders or followers must be missing for the spots to be offered.
            'open_spots_from' => ['sometimes', 'integer', 'min:1', 'max:6'],
            // Students can ask for a partner; off, only managers link partners.
            'partner_requests_enabled' => ['sometimes', 'boolean'],
            // Students can put themselves on the waiting list of a full class; off, only managers do.
            'waitlist_join_enabled' => ['sometimes', 'boolean'],
            // The board where students look for someone to enrol or practise with.
            'bulletin_board_enabled' => ['sometimes', 'boolean'],
            // Absences a student can report per term; empty for no limit.
            'max_absences_per_term' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:99'],
            // Days after the missed class a recovery can be used; empty for no expiry.
            'recovery_days' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:365'],
            'achievements_enabled' => ['sometimes', 'boolean'],
            // Families of badges switched off; the rest stay on.
            'achievement_families_off' => ['sometimes', 'array'],
            'achievement_families_off.*' => ['string', 'distinct', Rule::in(Catalogue::FAMILIES)],
            // Class recap videos: on or off, days kept after the class (null: no last day), and space for all of them.
            'recaps_enabled' => ['sometimes', 'boolean'],
            'recap_days' => ['sometimes', 'nullable', 'integer', Rule::in([30, 60, 90, 180])],
            'recap_space_mb' => ['sometimes', 'integer', 'min:500', 'max:1000000'],
            // Whether students and teachers can turn on two-step login; managers always can.
            'two_factor_students' => ['sometimes', 'boolean'],
            'two_factor_teachers' => ['sometimes', 'boolean'],
            // Managers must log in with a code too. Only a manager who already does can ask it of the others.
            'two_factor_managers' => ['sometimes', 'boolean', fn (string $attribute, mixed $value, Closure $fail) => ! $request->boolean($attribute) || TwoFactor::enabled($request->user()) || $fail(__('privacy.two_step_first'))],
            // Notifications on phones and computers; off, everything goes by email.
            'push_enabled' => ['sometimes', 'boolean'],
            // Years after which the data of students who left is deleted by itself; empty for never.
            'erase_former_after_years' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:20'],
            // How students and teachers reach the school, shown once they are logged in.
            'contact_phone' => ['sometimes', 'nullable', 'string', 'max:40', 'regex:/^[0-9+() .\/-]+$/'],
            // It becomes a mailto: link, where these marks would add a subject, a text or more people.
            'contact_email' => ['sometimes', 'nullable', 'email', 'max:255', 'not_regex:/[?&%\s]/'],
            // ISO 4217 code of the money prices are in, such as EUR.
            'currency' => ['sometimes', 'string', 'regex:/^[A-Z]{3}$/'],
            'accent_color' => ['sometimes', 'nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            // The default look or an installed skin.
            'skin' => ['bail', 'sometimes', 'string', fn (string $attribute, mixed $value, Closure $fail) => $value === SkinManifest::DEFAULT || $this->skins->find($value) !== null || $fail(__('skins.not_installed'))],
            // Light, dark or as the device (system) for everyone; empty when each person picks their own.
            'theme_lock' => ['sometimes', 'nullable', Rule::in(['system', 'light', 'dark'])],
            // A PNG, JPEG or WebP as a data URL; the app shrinks it before sending. No SVG,
            // which could carry scripts. About 300 KB of image at most.
            'logo' => ['bail', 'sometimes', 'nullable', 'string', 'max:400000', DataImage::RULE, new ReadableImage],
        ]);
        // The public demo takes no pictures.
        if (DemoMode::enabled()) {
            unset($data['logo']);
        }
        if (isset($data['accent_color'])) {
            $data['accent_color'] = strtolower($data['accent_color']);
        }

        $settings = TimetableLock::change(function () use ($data, $scheduler) {
            $settings = Setting::current();
            $settings->update($data);
            // Class times are local times, so their UTC start changes with the time zone.
            if ($settings->wasChanged('timezone')) {
                $scheduler->syncAll();
            }

            return $settings;
        });

        return new SettingsResource($settings);
    }
}
