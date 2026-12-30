<?php

namespace Tests\Feature;

use App\Http\Controllers\Auth\TwoFactorLoginController;
use App\Mail\TwoFactorBlocked;
use App\Models\User;
use App\Support\Security\Totp;
use App\Support\Security\TwoFactor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Sleep;
use Tests\Support\MakesSchool;
use Tests\TestCase;

class TwoFactorTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create(['email' => 'ana@example.com']);
    }

    private function code(string $secret, int $offset = 0): string
    {
        $totp = new Totp;

        return $totp->at($secret, intdiv(now()->getTimestamp(), 30) + $offset);
    }

    /** Turns it on for the manager and returns the secret and recovery codes. */
    private function turnOn(): array
    {
        $secret = $this->actingAs($this->manager)
            ->postJson('/api/profile/two-factor', ['current_password' => 'password'])
            ->assertOk()->json('data.secret');
        $codes = $this->postJson('/api/profile/two-factor/confirm', ['code' => $this->code($secret)])
            ->assertOk()->assertJsonPath('user.two_factor', true)->json('recovery_codes');
        $this->postJson('/api/auth/logout');
        $this->app['auth']->forgetGuards();
        // The code that turned it on cannot be used again: wait for the next one.
        $this->travel(30)->seconds();

        return [$secret, $codes];
    }

    /** Logs in up to the second step, and returns a code that would be right now. */
    private function passwordAccepted(): string
    {
        [$secret] = $this->turnOn();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertOk()->assertJsonPath('two_factor', true);

        return $this->code($secret);
    }

    public function test_the_totp_codes_match_the_rfc_examples(): void
    {
        $totp = new Totp;
        $secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // "12345678901234567890"

        $this->assertSame('287082', $totp->at($secret, intdiv(59, 30)));
        $this->assertSame('081804', $totp->at($secret, intdiv(1111111109, 30)));
        $this->assertSame(intdiv(59, 30), $totp->verify($secret, '287 082', 59));
        $this->assertNull($totp->verify($secret, '287082', 59 + 90));
        $this->assertMatchesRegularExpression('/^[A-Z2-7]{32}$/', $totp->secret());
        $this->assertStringStartsWith('otpauth://totp/Swing%3Aana%40example.com?secret=', $totp->uri($secret, 'ana@example.com', 'Swing'));
    }

    public function test_a_phone_clock_half_a_minute_off_still_works(): void
    {
        $totp = new Totp;
        $secret = $totp->secret();
        $now = 1_800_000_000;
        $step = intdiv($now, 30);

        foreach ([$step - 1, $step, $step + 1] as $near) {
            $this->assertSame($near, $totp->verify($secret, $totp->at($secret, $near), $now));
        }
        foreach ([$step - 2, $step + 2] as $far) {
            $this->assertNull($totp->verify($secret, $totp->at($secret, $far), $now));
        }
    }

    public function test_turning_it_on_needs_the_password_and_a_first_code(): void
    {
        $this->actingAs($this->manager)->postJson('/api/profile/two-factor', ['current_password' => 'wrong'])
            ->assertJsonValidationErrors('current_password');

        $start = $this->postJson('/api/profile/two-factor', ['current_password' => 'password'])->assertOk();
        $this->assertStringStartsWith('otpauth://totp/', $start->json('data.uri'));
        // Not on until a code from the app proves it was set up.
        $this->getJson('/api/session')->assertJsonPath('user.two_factor', false);
        $this->postJson('/api/profile/two-factor/confirm', ['code' => '000000'])->assertJsonValidationErrors('code');

        $codes = $this->postJson('/api/profile/two-factor/confirm', ['code' => $this->code($start->json('data.secret'))])
            ->assertOk()->json('recovery_codes');
        $this->assertCount(8, $codes);
        // The secret is stored encrypted and never shown again.
        $this->assertStringNotContainsString($start->json('data.secret'), (string) $this->manager->fresh()->getRawOriginal('two_factor_secret'));
        $this->postJson('/api/profile/two-factor', ['current_password' => 'password'])->assertStatus(422);
    }

    public function test_login_then_asks_for_the_code(): void
    {
        [$secret] = $this->turnOn();

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertOk()->assertJson(['two_factor' => true])->assertJsonMissingPath('user');
        $this->assertGuest();
        $this->getJson('/api/manager/dashboard')->assertUnauthorized();

        $this->postJson('/api/auth/two-factor', ['code' => '123456'])->assertJsonValidationErrors('code');
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])
            ->assertOk()->assertJsonPath('user.email', 'ana@example.com');
        $this->assertAuthenticatedAs($this->manager);
    }

    public function test_a_code_works_once_and_the_step_expires(): void
    {
        [$secret] = $this->turnOn();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password']);
        // The code used to turn it on cannot be replayed.
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret, -1)])->assertJsonValidationErrors('code');
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])->assertOk();
        $this->postJson('/api/auth/logout');
        $this->app['auth']->forgetGuards();

        // A code is only waited for five minutes after the password.
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password']);
        $this->travel(6)->minutes();
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])
            ->assertJsonValidationErrors('code');
        $this->assertGuest();
    }

    public function test_five_wrong_codes_mean_typing_the_password_again(): void
    {
        [$secret] = $this->turnOn();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password']);
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/two-factor', ['code' => '00000'.$i]);
        }
        $this->travel(31)->seconds();
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])->assertJsonValidationErrors('code');
        $this->assertGuest();
    }

    public function test_a_recovery_code_works_once(): void
    {
        [, $codes] = $this->turnOn();

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password']);
        $this->postJson('/api/auth/two-factor', ['code' => strtolower($codes[0])])->assertOk();
        $this->postJson('/api/auth/logout');
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password']);
        $this->postJson('/api/auth/two-factor', ['code' => $codes[0]])->assertJsonValidationErrors('code');
        // Written down without the dash, or with spaces, it is the same code.
        $this->postJson('/api/auth/two-factor', ['code' => ' '.str_replace('-', ' ', $codes[1])])->assertOk();
        $this->postJson('/api/auth/logout');
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password']);
        $this->postJson('/api/auth/two-factor', ['code' => str_replace('-', '', $codes[2])])->assertOk();
    }

    public function test_it_can_be_turned_off_with_the_password_or_from_the_hosting(): void
    {
        $this->turnOn();
        $this->actingAs($this->manager)->deleteJson('/api/profile/two-factor', ['current_password' => 'wrong'])
            ->assertJsonValidationErrors('current_password');
        $this->deleteJson('/api/profile/two-factor', ['current_password' => 'password'])->assertNoContent();
        $this->getJson('/api/session')->assertJsonPath('user.two_factor', false);

        $this->travel(30)->seconds();
        $this->turnOn();
        Artisan::call('two-factor:off', ['email' => 'ana@example.com']);
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])
            ->assertJsonPath('user.email', 'ana@example.com');
    }

    public function test_the_health_list_suggests_it_to_managers(): void
    {
        Http::fake();
        $state = fn () => collect($this->actingAs($this->manager)->getJson('/api/manager/system/health')->assertOk()->json('checks'))
            ->firstWhere('key', 'two_factor');

        $this->assertSame('warn', $state()['state']);
        $this->assertSame([$this->manager->name], $state()['detail']['managers']);
        $this->turnOn();
        $this->app['auth']->forgetGuards();
        $this->assertSame('ok', $state()['state']);
    }

    /** @return array{0: User, 1: array{two_factor_secret: string, two_factor_confirmed_at: mixed}} */
    private function withTwoFactor(string $role): array
    {
        $on = ['two_factor_secret' => (new Totp)->secret(), 'two_factor_confirmed_at' => now()];
        $user = User::factory()->create(['email' => "{$role}@example.com", 'role' => $role]);
        $user->forceFill($on)->save();

        return [$user, $on];
    }

    public function test_students_and_teachers_can_turn_it_on_only_when_the_school_allows_it(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        $teacher = User::factory()->create(['role' => 'teacher']);
        $start = fn (User $user) => $this->actingAs($user)->postJson('/api/profile/two-factor', ['current_password' => 'password']);

        // Off for both until the school chooses; managers always can.
        $this->actingAs($this->manager)->getJson('/api/session')->assertJsonPath('user.two_factor_allowed', true);
        $this->getJson('/api/manager/settings')
            ->assertJsonPath('two_factor_students', false)->assertJsonPath('two_factor_teachers', false);
        foreach ([$student, $teacher] as $user) {
            $start($user)->assertForbidden();
            $this->postJson('/api/profile/two-factor/confirm', ['code' => '123456'])->assertForbidden();
            $this->getJson('/api/session')->assertJsonPath('user.two_factor_allowed', false);
        }

        $school = ['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'es'];
        $this->actingAs($this->manager)->putJson('/api/manager/settings', $school + ['two_factor_teachers' => true])
            ->assertOk()->assertJsonPath('two_factor_teachers', true)->assertJsonPath('two_factor_students', false);
        $start($student)->assertForbidden();
        $secret = $start($teacher)->assertOk()->json('data.secret');
        $this->getJson('/api/session')->assertJsonPath('user.two_factor_allowed', true);
        $this->postJson('/api/profile/two-factor/confirm', ['code' => $this->code($secret)])->assertOk();

        $this->actingAs($this->manager)->putJson('/api/manager/settings', $school + ['two_factor_students' => true])->assertOk();
        $start($student)->assertOk();
    }

    public function test_whoever_has_it_on_keeps_it_when_the_school_does_not_allow_it(): void
    {
        [$student, $on] = $this->withTwoFactor('student');

        $this->postJson('/api/auth/login', ['email' => $student->email, 'password' => 'password'])
            ->assertOk()->assertJson(['two_factor' => true]);
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($on['two_factor_secret'])])
            ->assertOk()->assertJsonPath('user.two_factor', true)->assertJsonPath('user.two_factor_allowed', false);

        $this->deleteJson('/api/profile/two-factor', ['current_password' => 'password'])->assertNoContent();
        $this->postJson('/api/profile/two-factor', ['current_password' => 'password'])->assertForbidden();
    }

    public function test_a_manager_turns_it_off_for_a_student_or_teacher_who_changed_phone(): void
    {
        [$student] = $this->withTwoFactor('student');
        [$teacher] = $this->withTwoFactor('teacher');

        $this->actingAs($this->manager)->getJson("/api/manager/students/{$student->id}")->assertJsonPath('data.two_factor', true);
        $this->getJson('/api/manager/teachers')->assertJsonPath('data.0.two_factor', true);

        foreach ([$student, $teacher] as $user) {
            $this->deleteJson("/api/manager/users/{$user->id}/two-factor")->assertNoContent();
            $this->assertNull($user->fresh()->two_factor_secret);
            $this->assertDatabaseHas('audit_events', ['action' => 'two_factor_reset', 'user_id' => $this->manager->id, 'detail' => $user->name]);
        }
        // Nothing to turn off: nothing to log.
        $this->deleteJson("/api/manager/users/{$student->id}/two-factor")->assertNoContent();
        $this->assertDatabaseCount('audit_events', 2);
        $this->getJson("/api/manager/students/{$student->id}")->assertJsonPath('data.two_factor', false);

        $this->postJson('/api/auth/logout');
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/login', ['email' => $student->email, 'password' => 'password'])
            ->assertOk()->assertJsonPath('user.email', $student->email);
    }

    public function test_a_manager_never_turns_it_off_for_another_manager(): void
    {
        [$other] = $this->withTwoFactor('manager');

        $this->actingAs($this->manager)->deleteJson("/api/manager/users/{$other->id}/two-factor")->assertNotFound();
        $this->assertNotNull($other->fresh()->two_factor_confirmed_at);
    }

    public function test_wrong_codes_block_the_account_whatever_the_password_says(): void
    {
        Mail::fake();
        [$secret] = $this->turnOn();
        $login = fn () => $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertOk();
        $try = fn (string $code) => $this->postJson('/api/auth/two-factor', ['code' => $code]);
        $login();
        for ($i = 0; $i < 5; $i++) {
            $try('00000'.$i)->assertJsonValidationErrors('code');
        }
        // Typing the password again does not give more tries, and the right code is not looked at.
        $login();
        $this->travel(31)->seconds();
        $try($this->code($secret))->assertJsonValidationErrors(['code' => __('auth.two_factor_blocked', ['minutes' => 15])]);
        $this->assertGuest();
        Mail::assertSent(TwoFactorBlocked::class, 1);
        Mail::assertSent(TwoFactorBlocked::class, fn (TwoFactorBlocked $m) => $m->hasTo('ana@example.com') && str_contains($m->render(), '127.0.0.1'));

        $this->travel(15)->minutes();
        $login();
        $try($this->code($secret))->assertOk();
        $this->assertAuthenticatedAs($this->manager);
    }

    public function test_a_code_that_waits_too_long_for_its_turn_is_asked_for_again(): void
    {
        [$secret] = $this->turnOn();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertOk();
        $this->travel(31)->seconds();
        // Another request is checking a code for this account right now.
        $other = Cache::lock('two-factor-login|'.$this->manager->id, 10);
        $other->get();
        Sleep::fake(syncWithCarbon: true);

        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])
            ->assertJsonValidationErrors(['code' => __('auth.throttle', ['seconds' => 10])]);
        $this->assertGuest();
        $other->release();
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])->assertOk();
    }

    public function test_twenty_wrong_codes_in_a_day_block_until_the_next_or_a_new_password(): void
    {
        [$secret] = $this->turnOn();
        for ($i = 0; $i < 20; $i++) {
            if ($i % 5 === 0) {
                $this->travel(16)->minutes();
                $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertOk();
            }
            $this->postJson('/api/auth/two-factor', ['code' => sprintf('%06d', $i)])->assertJsonValidationErrors('code');
        }
        $this->travel(16)->minutes();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertOk();
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])->assertJsonValidationErrors('code');

        $this->postJson('/api/auth/reset-password', [
            'token' => Password::broker('users')->createToken($this->manager), 'email' => 'ana@example.com',
            'password' => 'Another-pass-1', 'password_confirmation' => 'Another-pass-1',
        ])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'Another-pass-1'])->assertOk();
        $this->postJson('/api/auth/two-factor', ['code' => $this->code($secret)])->assertOk();
    }

    public function test_turning_it_on_logs_out_the_other_devices(): void
    {
        config(['session.driver' => 'database']);
        $row = fn (string $id, int $user) => DB::table('sessions')->insert(['id' => $id, 'user_id' => $user, 'payload' => '', 'last_activity' => time()]);
        $other = User::factory()->create();
        $row('stolen', $this->manager->id);
        $row('somebody-else', $other->id);
        $secret = $this->actingAs($this->manager)->postJson('/api/profile/two-factor', ['current_password' => 'password'])->json('data.secret');
        $before = $this->manager->fresh()->remember_token;
        $this->postJson('/api/profile/two-factor/confirm', ['code' => $this->code($secret)])->assertOk();

        // "Keep me logged in" elsewhere stops working too. Before logging out, which changes it as well.
        $this->assertNotSame($before, $this->manager->fresh()->remember_token);
        $this->assertFalse(DB::table('sessions')->where('id', 'stolen')->exists());
        $this->assertTrue(DB::table('sessions')->where('id', 'somebody-else')->exists());
    }

    public function test_the_code_of_a_two_step_login_is_asked_for_only_a_while(): void
    {
        $code = $this->passwordAccepted();
        $this->travel(6)->minutes();
        $this->postJson('/api/auth/two-factor', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', __('auth.two_factor_expired'));
    }

    public function test_someone_switched_off_halfway_through_a_two_step_login_stays_out(): void
    {
        $code = $this->passwordAccepted();
        $this->manager->update(['active' => false]);
        $this->postJson('/api/auth/two-factor', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', __('auth.two_factor_expired'));
        $this->assertGuest();
    }

    public function test_a_second_step_reset_by_a_manager_meanwhile_sends_them_back_to_the_password(): void
    {
        $code = $this->passwordAccepted();
        app(TwoFactor::class)->disable($this->manager->refresh());
        $this->postJson('/api/auth/two-factor', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', __('auth.two_factor_expired'));
        $this->assertGuest();
        // Nothing is left waiting for a code.
        $this->assertNull(session(TwoFactorLoginController::PENDING));
    }
}
