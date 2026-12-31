<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Mail\SchoolMail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Sleep;
use Tests\Support\MakesSchool;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['school_name' => 'Test School', 'locale' => 'es']);
    }

    public function test_session_reports_guest_and_school(): void
    {
        $this->getJson('/api/session')
            ->assertOk()
            ->assertJson([
                'installed' => true,
                'user' => null,
                'school' => ['name' => 'Test School', 'timezone' => 'Europe/Madrid', 'locale' => 'es'],
            ]);
    }

    public function test_user_can_log_in_and_session_shows_them(): void
    {
        $user = User::factory()->manager()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.role', 'manager')
            ->assertJsonMissingPath('user.password');

        $this->getJson('/api/session')->assertJsonPath('user.email', 'ana@example.com');
    }

    public function test_emails_follow_the_language_the_app_shows_someone_who_never_chose_one(): void
    {
        $ana = User::factory()->create(['locale' => null]);
        $app = ['X-Requested-With' => 'XMLHttpRequest'];
        $this->actingAs($ana)->getJson('/api/events', $app + ['Accept-Language' => 'fr'])->assertOk();
        $this->assertSame('fr', SchoolMail::localeOf($ana->refresh()));
        // It is not a choice: the profile still has none, and another language picked in the app's menu counts.
        $this->getJson('/api/session')->assertJsonPath('user.locale', null);
        $this->getJson('/api/events', $app + ['Accept-Language' => 'de'])->assertOk();
        $this->assertSame('de', SchoolMail::localeOf($ana->refresh()));
        // A picture asks in the browser's languages.
        $this->get('/api/events', ['Accept-Language' => 'en-GB,en'])->assertOk();
        $this->assertSame('de', SchoolMail::localeOf($ana->refresh()));

        $ana->update(['locale' => 'es']);
        $this->actingAs($ana)->getJson('/api/events', $app + ['Accept-Language' => 'fr'])->assertOk();
        $this->assertSame('es', SchoolMail::localeOf($ana->refresh()));
    }

    public function test_wrong_password_is_rejected(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'nope'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->assertGuest();
    }

    public function test_inactive_user_cannot_log_in(): void
    {
        User::factory()->inactive()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertStatus(422);

        $this->assertGuest();
    }

    public function test_login_is_throttled_after_five_failures(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'nope']);
        }

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertStatus(422);
        $this->assertGuest();
    }

    public function test_an_unknown_email_costs_a_password_check_like_a_known_one(): void
    {
        // Otherwise the answer comes sooner, and tells who has an account.
        Hash::shouldReceive('make')->andReturn('the hash of a password nobody has');
        Hash::shouldReceive('check')->once()->with('nope', 'the hash of a password nobody has')->andReturnFalse();

        $this->postJson('/api/auth/login', ['email' => 'nobody@example.com', 'password' => 'nope'])
            ->assertJsonValidationErrors(['email' => __('auth.failed')]);
    }

    public function test_passwords_for_one_account_are_checked_one_at_a_time(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);
        // Another request is checking a password for this account right now.
        Cache::lock('login|'.sha1('login-account|ana@example.com'), 15)->get();
        Sleep::fake(syncWithCarbon: true);

        // This one waits its turn, and gives up without having looked at the password.
        $this->postJson('/api/auth/login', ['email' => 'Ana@Example.com', 'password' => 'password'])
            ->assertJsonValidationErrors('email');
        $this->assertGuest();
    }

    public function test_one_account_is_locked_for_a_while_whatever_the_address(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        // A script spreading its guesses over many addresses.
        for ($i = 0; $i < 20; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "203.0.113.$i"])
                ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'nope']);
        }

        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.7'])
            ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertJsonValidationErrors('email');
        $this->assertGuest();

        $this->travel(16)->minutes();
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.7'])
            ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertOk();
    }

    public function test_one_address_cannot_try_many_accounts(): void
    {
        for ($i = 0; $i < 30; $i++) {
            $this->postJson('/api/auth/login', ['email' => "user$i@example.com", 'password' => 'nope']);
        }

        $this->postJson('/api/auth/login', ['email' => 'other@example.com', 'password' => 'nope'])
            ->assertStatus(429);
    }

    public function test_loading_pages_does_not_use_up_the_login_limit(): void
    {
        User::factory()->manager()->create(['email' => 'ana@example.com']);

        // Many people behind the school's one address opening the login page.
        for ($i = 0; $i < 40; $i++) {
            $this->getJson('/api/session')->assertOk();
            $this->getJson('/api/school/logo');
        }

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertOk();
    }

    public function test_every_rate_limit_keeps_its_own_count(): void
    {
        $unnamed = collect(Route::getRoutes()->getRoutes())
            ->flatMap(fn ($route) => collect($route->gatherMiddleware())
                ->filter(fn ($m) => is_string($m) && preg_match('/^throttle:\d+,\d+$/', $m))
                ->map(fn ($m) => $route->uri().' '.$m))
            ->values()
            ->all();

        $this->assertSame([], $unnamed, 'Name the throttle (throttle:max,minutes,name): unnamed ones share one count.');
    }

    public function test_messages_follow_the_interface_language(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $this->withHeader('Accept-Language', 'es')
            ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'nope'])
            ->assertJsonPath('errors.email.0', 'El correo o la contraseña no son correctos.');
    }

    public function test_user_can_log_out(): void
    {
        $this->actingAs(User::factory()->create());

        $this->postJson('/api/auth/logout')->assertNoContent();
        $this->assertGuest('web');
    }

    public function test_logging_out_leaves_the_other_devices_logged_in(): void
    {
        $user = User::factory()->create(['remember_token' => 'kept-by-every-device']);
        $this->actingAs($user)->postJson('/api/auth/logout')->assertNoContent();
        // Each device that asked to stay logged in has this token: with a new one they would all be out.
        $this->assertSame('kept-by-every-device', $user->fresh()->remember_token);
    }

    public function test_guests_get_401_on_protected_endpoints(): void
    {
        $this->putJson('/api/profile', ['name' => 'X'])->assertUnauthorized();
    }
}
