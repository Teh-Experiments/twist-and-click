<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\Setting;
use App\Support\Demo\DemoMode;
use App\Support\Mail\SchoolMail;
use App\Support\Skins\SkinLibrary;
use App\Support\Skins\SkinManifest;
use App\Support\System\DatabaseStatus;
use App\Support\System\Installation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * First call the Angular app makes: is the school installed, who is logged in,
 * and the school's name and defaults. Always answers 200.
 */
class SessionController extends Controller
{
    /**
     * @response array{
     *   installed: bool,
     *   update_required: bool,
     *   demo?: bool,
     *   user: UserResource|null,
     *   school: array{
     *     name: string,
     *     timezone: string,
     *     locale: string,
     *     accent_color: string|null,
     *     skin: string,
     *     skin_css: string|null,
     *     theme_lock: 'system'|'light'|'dark'|null,
     *     logo_url: string|null,
     *     source_url: string|null,
     *     currency: string,
     *     achievements: bool,
     *     recaps: bool,
     *     partner_requests: bool,
     *     bulletin_board: bool,
     *     contact: array{phone: string|null, email: string|null}|null,
     *     mail_configured: bool|null
     *   }|null
     * }
     */
    public function show(Request $request, DatabaseStatus $status, SkinLibrary $skins): JsonResponse
    {
        if (! Installation::isInstalled()) {
            return response()->json(['installed' => false, 'update_required' => false, 'user' => null, 'school' => null]);
        }

        $settings = Setting::loaded();
        $user = $request->user();
        $skin = $skins->find($settings?->skin);

        return response()->json([
            'installed' => true,
            'update_required' => $status->updateRequired(),
            // The public demo: the login page offers "Try as" buttons.
            'demo' => DemoMode::enabled(),
            'user' => $user ? new UserResource($user) : null,
            'school' => $settings ? [
                'name' => $settings->school_name,
                'timezone' => $settings->timezone,
                'locale' => $settings->locale,
                'accent_color' => $settings->accent_color,
                // The default look has no styles of its own (App\Support\Skins\SkinLibrary).
                'skin' => $skin->manifest->id ?? SkinManifest::DEFAULT,
                'skin_css' => $skin?->css(),
                // Light or dark for everyone, when the school does not leave it to each person.
                'theme_lock' => $settings->theme_lock,
                'logo_url' => $settings->logoUrl(),
                // The "Source code" link of the login page.
                'source_url' => $settings->sourceUrl(),
                // For prices and income; before the update that adds it, euros.
                'currency' => $settings->currency ?? 'EUR',
                // Students earn badges, unless the school switched them off.
                'achievements' => (bool) $settings->achievements_enabled,
                // Class recap videos, once the school switches them on.
                'recaps' => (bool) $settings->recaps_enabled,
                // Students can ask for a partner, unless the school links partners itself.
                'partner_requests' => (bool) ($settings->partner_requests_enabled ?? true),
                // Students can look for a partner on the board.
                'bulletin_board' => (bool) ($settings->bulletin_board_enabled ?? true),
                // How to reach the school: only for the people of the school, not on the login page.
                'contact' => $user && ($settings->contact_phone || $settings->contact_email)
                    ? ['phone' => $settings->contact_phone, 'email' => $settings->contact_email] : null,
                // Whether people can be told by email, which only concerns who offers to tell them.
                'mail_configured' => $user?->isManager() ? SchoolMail::configured() : null,
            ] : null,
        ]);
    }

    /**
     * What a phone needs to keep the app on its home screen: the school's name
     * and the app's icons. Addresses are relative to this one, so they also work
     * when the app is in a subfolder. "minimal-ui" keeps a way back on the
     * screen; iPhones don't know "display_override" and take "standalone",
     * which the older ones ask for before they allow notifications.
     */
    public function manifest(): JsonResponse
    {
        $settings = Installation::isInstalled() ? Setting::loaded() : null;

        return response()->json([
            'name' => $settings->school_name ?? 'Twist and Click',
            'start_url' => '../../',
            'scope' => '../../',
            'display' => 'standalone',
            'display_override' => ['minimal-ui'],
            'icons' => [
                ['src' => '../../icon.svg', 'sizes' => 'any', 'type' => 'image/svg+xml'],
                ['src' => '../../icon-192.png', 'sizes' => '192x192', 'type' => 'image/png'],
                ['src' => '../../icon-512.png', 'sizes' => '512x512', 'type' => 'image/png'],
                // With room around it, for phones that cut icons into a circle.
                ['src' => '../../icon-maskable-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'],
            ],
        ]);
    }

    /** The school's logo, for the menu and the sign-in page. Public, so the login page can show it. */
    public function logo(): Response
    {
        $image = Setting::loaded()?->logoImage();
        abort_if($image === null, 404);

        return response($image['bytes'], 200, [
            'Content-Type' => $image['type'],
            // The address carries a fingerprint of the image, so it can be cached for good.
            'Cache-Control' => 'public, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
