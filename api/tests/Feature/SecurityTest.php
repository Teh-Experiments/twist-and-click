<?php

namespace Tests\Feature;

use App\Models\Holiday;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Password;
use Tests\Support\MakesSchool;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['school_name' => 'Test School']);
    }

    public function test_weak_passwords_are_refused_on_profile_change(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->putJson('/api/profile/password', [
                'current_password' => 'password',
                'password' => 'longbutweak',
                'password_confirmation' => 'longbutweak',
            ])
            ->assertJsonValidationErrors('password');
    }

    public function test_weak_passwords_are_refused_on_reset(): void
    {
        $user = User::factory()->create();
        $token = Password::broker('users')->createToken($user);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'Abcdefg1',
            'password_confirmation' => 'Abcdefg1',
        ])->assertJsonValidationErrors('password');
    }

    public function test_no_other_website_is_told_it_may_read_the_answers(): void
    {
        $this->getJson('/api/session', ['Origin' => 'https://elsewhere.example'])
            ->assertOk()
            ->assertHeaderMissing('Access-Control-Allow-Origin');
    }

    public function test_browsers_keep_no_copy_of_the_answers(): void
    {
        $this->assertSame('no-store, private', $this->getJson('/api/session')->assertOk()->headers->get('Cache-Control'));
        // Nor of the refusals.
        $this->assertSame('no-store, private', $this->getJson('/api/notices')->assertUnauthorized()->headers->get('Cache-Control'));
    }

    public function test_reset_with_an_unknown_email_looks_like_a_bad_token(): void
    {
        $this->postJson('/api/auth/reset-password', [
            'token' => 'whatever',
            'email' => 'nobody@example.com',
            'password' => 'Strong-pass-1',
            'password_confirmation' => 'Strong-pass-1',
        ])
            ->assertJsonValidationErrors(['email' => __('passwords.token')]);
    }

    public function test_a_password_change_elsewhere_logs_this_session_out(): void
    {
        $user = User::factory()->create();
        $oldHash = Auth::guard('web')->hashPasswordForCookie($user->password);
        $user->update(['password' => 'Another-pass-1']);

        $this->actingAs($user)
            ->withSession(['password_hash_web' => $oldHash])
            ->getJson('/api/student/classes')
            ->assertUnauthorized();
    }

    public function test_a_deactivated_account_is_logged_out(): void
    {
        $user = User::factory()->create(['active' => false]);

        $this->actingAs($user)->getJson('/api/student/classes')->assertUnauthorized();
        $this->actingAs($user)->getJson('/api/session')->assertOk()->assertJsonPath('user', null);
    }

    public function test_api_answers_carry_security_headers(): void
    {
        $this->getJson('/api/session')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Referrer-Policy', 'same-origin')
            ->assertHeaderMissing('Strict-Transport-Security');

        $this->getJson('https://localhost/api/session')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    public function test_session_cookie_is_secure_on_https(): void
    {
        $this->get('https://localhost/api/session');
        $this->assertTrue(config('session.secure'));
    }

    public function test_a_forwarded_client_address_is_not_believed_by_default(): void
    {
        $user = User::factory()->create(['email' => 'ana@example.com']);

        // Changing X-Forwarded-For on each try must not reset the attempt limit.
        for ($i = 0; $i < 5; $i++) {
            $this->withHeader('X-Forwarded-For', "10.0.0.$i")
                ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'nope']);
        }

        $this->withHeader('X-Forwarded-For', '10.0.0.99')
            ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertJsonValidationErrors('email');
    }

    public function test_forwarded_https_is_still_understood(): void
    {
        $this->withHeader('X-Forwarded-Proto', 'https')
            ->getJson('/api/session')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000');
    }

    public function test_listed_proxies_can_forward_the_client_address(): void
    {
        config(['dance.trusted_proxies' => '*']);
        User::factory()->create(['email' => 'ana@example.com']);

        for ($i = 0; $i < 5; $i++) {
            $this->withHeader('X-Forwarded-For', '10.0.0.1')
                ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'nope']);
        }

        // Another client behind the trusted proxy is not blocked.
        $this->withHeader('X-Forwarded-For', '10.0.0.2')
            ->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertOk();
    }

    public function test_force_https_covers_the_api_too(): void
    {
        Setting::current()->update(['force_https' => true]);
        $this->get('http://school.test/api/calendar/x.ics?a=1')->assertStatus(301)->assertRedirect('https://school.test/api/calendar/x.ics?a=1');
        $this->postJson('http://school.test/api/auth/login', ['email' => 'a@example.com', 'password' => 'x'])->assertForbidden();
        $this->getJson('https://school.test/api/session')->assertOk();
        // Behind a proxy that says so, as the rule for the pages does.
        config(['dance.trusted_proxies' => '10.0.0.1']);
        $this->getJson('http://school.test/api/session', ['X-Forwarded-Proto' => 'https'])->assertOk();

        Setting::current()->update(['force_https' => false]);
        $this->getJson('http://school.test/api/session')->assertOk();
    }

    public function test_the_contact_address_cannot_add_to_the_mail_it_opens(): void
    {
        $this->actingAs(User::factory()->manager()->create());
        $settings = ['school_name' => 'Test School', 'timezone' => 'Europe/Madrid', 'locale' => 'en'];
        foreach (['a?bcc=x@example.com', 'a&b@example.com', 'a%0ab@example.com'] as $email) {
            $this->putJson('/api/manager/settings', $settings + ['contact_email' => $email])->assertJsonValidationErrors('contact_email');
        }
        $this->putJson('/api/manager/settings', $settings + ['contact_email' => 'hello+dance@example.com'])->assertOk();
    }

    public function test_nul_bytes_are_taken_out(): void
    {
        $this->actingAs(User::factory()->manager()->create());
        $days = ['starts_on' => '2027-05-01', 'ends_on' => "2027-05-02\0"];
        $this->postJson('/api/manager/holidays', ['name' => "Lab\0our Day"] + $days)->assertCreated();
        $this->assertSame('Labour Day', Holiday::query()->sole()->name);

        $this->postJson('/api/manager/holidays', ['name' => 'x', 'ends_on' => "2027-05-02\0x"] + $days)
            ->assertJsonValidationErrors('ends_on');
        $this->getJson('/api/manager/holidays/preview?starts_on=2027-05-01&ends_on=2027-05-02%00')->assertOk();
    }

    public function test_a_list_where_a_text_goes_is_refused(): void
    {
        $this->actingAs(User::factory()->manager()->create());
        $this->putJson('/api/manager/settings', ['skin' => ['escenario']])->assertJsonValidationErrors('skin');
        $list = ['current_password' => ['password']];
        $this->putJson('/api/profile', $list + ['name' => 'Marta', 'email' => 'new@example.com'])
            ->assertJsonValidationErrors('current_password');
        $this->putJson('/api/profile/password', $list + ['password' => 'x', 'password_confirmation' => 'x'])
            ->assertJsonValidationErrors('current_password');
        $this->postJson('/api/profile/two-factor', $list)->assertJsonValidationErrors('current_password');
        $this->postJson('/api/manager/managers', $list + ['name' => 'Eva', 'email' => 'eva@example.com'])
            ->assertJsonValidationErrors('current_password');
    }
}
