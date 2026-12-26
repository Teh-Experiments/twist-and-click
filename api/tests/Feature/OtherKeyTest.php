<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Tests\TestCase;

/** A database brought to a new api/.env, whose APP_KEY can't read what the old one encrypted. */
class OtherKeyTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create([
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en',
            'mail_host' => 'smtp.example.com', 'mail_port' => 465, 'mail_username' => 'school', 'mail_password' => 'secret',
        ]);
        $this->manager = User::factory()->manager()->create(['email' => 'marta@example.com', 'password' => 'Secret-123x']);
        $this->manager->forceFill([
            'two_factor_secret' => 'JBSWY3DPEHPK3PXP', 'two_factor_recovery_codes' => ['a'], 'two_factor_confirmed_at' => now(),
        ])->save();
        $this->assertSame(['a'], $this->manager->fresh()->two_factor_recovery_codes);
        $this->assertSame('secret', Setting::query()->sole()->mail_password);

        config(['app.key' => 'base64:'.base64_encode(random_bytes(32))]);
        app()->forgetInstance('encrypter');
        Crypt::clearResolvedInstances();
        Setting::forget();
    }

    public function test_everyone_still_gets_in_and_two_step_login_can_be_set_up_again(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'marta@example.com', 'password' => 'Secret-123x'], ['Referer' => config('app.url')])->assertOk();
        $this->getJson('/api/session')->assertOk()->assertJsonPath('user.two_factor', false);
        $this->postJson('/api/profile/two-factor', ['current_password' => 'Secret-123x'])->assertOk();
    }

    public function test_the_email_password_shows_as_missing_and_can_be_typed_again(): void
    {
        $account = ['mail_host' => 'smtp.example.com', 'mail_port' => 465, 'mail_username' => 'school', 'mail_password' => 'new', 'current_password' => 'Secret-123x'];
        $this->actingAs($this->manager)->getJson('/api/manager/system')->assertOk()->assertJsonPath('mail.account.has_password', false);
        $this->getJson('/api/manager/system/health')->assertOk();
        $this->putJson('/api/manager/system/mail', $account)->assertOk()->assertJsonPath('mail.account.has_password', true);
        $this->assertSame('new', Setting::query()->sole()->mail_password);
    }

    public function test_a_student_gets_a_new_calendar_link(): void
    {
        $student = User::factory()->create();
        $student->forceFill(['calendar_secret' => 'x', 'calendar_token' => 'y'])->save();
        $student->newQuery()->whereKey($student->id)->toBase()->update(['calendar_secret' => 'not readable with this key']);
        $this->actingAs($student->fresh())->getJson('/api/student/calendar-link')->assertOk()->assertJsonStructure(['url']);
        $this->assertNotSame('y', $student->fresh()->calendar_token);
    }
}
