<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The school's accent colour and logo, set in Settings > Appearance. */
class BrandingTest extends TestCase
{
    use RefreshDatabase;

    /** A 1x1 transparent PNG. */
    private const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    private array $base = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'es'];

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create($this->base);
        $this->actingAs(User::factory()->manager()->create());
    }

    public function test_accent_colour_and_logo_are_saved_and_shared_with_every_visitor(): void
    {
        $res = $this->putJson('/api/manager/settings', $this->base + [
            'accent_color' => '#0F766E',
            'logo' => 'data:image/png;base64,'.self::PNG,
        ])->assertOk()->assertJsonPath('accent_color', '#0f766e')->assertJsonMissingPath('logo');
        $url = $res->json('logo_url');
        $this->assertStringStartsWith('api/school/logo?v=', $url);

        // The sign-in page needs them too, so a visitor who is not logged in gets them.
        auth()->guard('web')->logout();
        $this->getJson('/api/session')
            ->assertJsonPath('school.accent_color', '#0f766e')
            ->assertJsonPath('school.logo_url', $url);

        $logo = $this->get('/'.$url)->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->assertSame(base64_decode(self::PNG), $logo->getContent());
        $this->assertStringContainsString('immutable', $logo->headers->get('Cache-Control'));
    }

    public function test_the_app_on_a_home_screen_has_the_schools_name_and_opens_the_app(): void
    {
        auth()->guard('web')->logout();
        $manifest = $this->getJson('/api/school/manifest')->assertOk()->assertJsonPath('name', 'Swing')->json();

        // Relative to api/school/manifest: the folder the app is in.
        $this->assertSame(['../../', '../../'], [$manifest['start_url'], $manifest['scope']]);
        foreach ($manifest['icons'] as $icon) {
            $this->assertFileExists(base_path('../web/public/'.basename($icon['src'])));
        }
    }

    public function test_a_skin_is_picked_and_every_visitor_gets_it(): void
    {
        $this->getJson('/api/session')->assertJsonPath('school.skin', 'escenario');
        $this->getJson('/api/manager/settings')->assertJsonPath('skin', 'escenario');

        $this->putJson('/api/manager/settings', $this->base + ['skin' => 'bosque', 'accent_color' => null])
            ->assertOk()->assertJsonPath('skin', 'bosque');

        auth()->guard('web')->logout();
        $this->getJson('/api/session')->assertJsonPath('school.skin', 'bosque')->assertJsonPath('school.accent_color', null);
    }

    public function test_only_known_skins_are_accepted_and_other_saves_keep_the_skin(): void
    {
        $this->putJson('/api/manager/settings', $this->base + ['skin' => 'neon'])->assertJsonValidationErrors('skin');
        $this->putJson('/api/manager/settings', $this->base + ['skin' => 'cabaret'])->assertOk();
        // Settings > School rules saves without it.
        $this->putJson('/api/manager/settings', $this->base + ['absence_notice_hours' => 6])->assertOk()->assertJsonPath('skin', 'cabaret');
    }

    public function test_the_school_can_set_light_or_dark_for_everyone(): void
    {
        $this->getJson('/api/session')->assertJsonPath('school.theme_lock', null);

        $this->putJson('/api/manager/settings', $this->base + ['theme_lock' => 'dark'])
            ->assertOk()->assertJsonPath('theme_lock', 'dark');
        // Settings > School rules saves without it.
        $this->putJson('/api/manager/settings', $this->base + ['absence_notice_hours' => 6])
            ->assertOk()->assertJsonPath('theme_lock', 'dark');

        // The sign-in page follows it too.
        auth()->guard('web')->logout();
        $this->getJson('/api/session')->assertJsonPath('school.theme_lock', 'dark');
    }

    public function test_the_choice_of_light_or_dark_can_go_back_to_each_person(): void
    {
        Setting::current()->update(['theme_lock' => 'light']);

        $this->putJson('/api/manager/settings', $this->base + ['theme_lock' => 'purple'])->assertJsonValidationErrors('theme_lock');
        $this->putJson('/api/manager/settings', $this->base + ['theme_lock' => null])
            ->assertOk()->assertJsonPath('theme_lock', null);
        $this->getJson('/api/session')->assertJsonPath('school.theme_lock', null);
    }

    public function test_branding_can_be_removed(): void
    {
        $this->putJson('/api/manager/settings', $this->base + ['accent_color' => '#123456', 'logo' => 'data:image/png;base64,'.self::PNG])->assertOk();
        $this->putJson('/api/manager/settings', $this->base + ['accent_color' => null, 'logo' => null])
            ->assertOk()
            ->assertJsonPath('accent_color', null)
            ->assertJsonPath('logo_url', null);

        $this->get('/api/school/logo')->assertNotFound();
    }

    public function test_only_colours_and_bitmap_images_are_accepted(): void
    {
        $this->putJson('/api/manager/settings', $this->base + ['accent_color' => 'violet'])->assertJsonValidationErrors('accent_color');
        // SVG can carry scripts, so it is refused.
        $this->putJson('/api/manager/settings', $this->base + ['logo' => 'data:image/png;base64,'.base64_encode('not a picture')])
            ->assertUnprocessable()->assertJsonValidationErrors(['logo']);
        $svg = 'data:image/svg+xml;base64,'.base64_encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
        $this->putJson('/api/manager/settings', $this->base + ['logo' => $svg])->assertJsonValidationErrors('logo');
    }

    public function test_saving_other_settings_keeps_the_branding(): void
    {
        $this->putJson('/api/manager/settings', $this->base + ['accent_color' => '#123456'])->assertOk();
        $this->putJson('/api/manager/settings', $this->base + ['absence_notice_hours' => 6])
            ->assertOk()
            ->assertJsonPath('accent_color', '#123456');
    }
}
