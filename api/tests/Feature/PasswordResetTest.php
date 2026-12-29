<?php

namespace Tests\Feature;

use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\User;
use App\Notifications\PasswordReset;
use App\Support\System\AnswerFirst;
use Carbon\CarbonInterval;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Sleep;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        // Asking for a link waits out a fixed time: not in the tests.
        Sleep::fake();
    }

    public function test_asking_for_a_link_takes_as_long_for_a_stranger_as_for_a_student(): void
    {
        Notification::fake();
        User::factory()->create(['email' => 'ana@example.com']);

        foreach (['ana@example.com', 'nobody@example.com'] as $email) {
            Sleep::fake();
            $this->postJson('/api/auth/forgot-password', ['email' => $email])->assertOk();
            // The rest of the fixed second is waited out, whatever was done in it.
            Sleep::assertSlept(fn (CarbonInterval $wait) => $wait->totalSeconds > 0.5 && $wait->totalSeconds <= 1, 1);
        }
    }

    public function test_reset_link_points_to_the_angular_page(): void
    {
        Notification::fake();
        config(['app.url' => 'https://school.example']);
        $user = User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/auth/forgot-password', ['email' => 'ana@example.com'])->assertOk();

        Notification::assertSentTo($user, PasswordReset::class, function (PasswordReset $notification) use ($user) {
            $url = $notification->toMail($user)->actionUrl;

            return str_starts_with($url, 'https://school.example/reset-password?token=')
                && str_contains($url, 'email=ana%40example.com');
        });
    }

    public function test_the_email_is_written_in_the_persons_language(): void
    {
        Setting::query()->create(['school_name' => 'Swingeando', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $user = User::factory()->create(['name' => 'Ana', 'locale' => 'es']);
        $mail = function (string $locale) use ($user): string {
            App::setLocale($locale);

            return (string) (new PasswordReset('token'))->toMail($user)->render();
        };

        $spanish = $mail('es');
        $this->assertStringContainsString('Hola, Ana:', $spanish);
        $this->assertStringContainsString('Cambiar la contraseña', $spanish);
        $this->assertStringContainsString('válido durante 60 minutos', $spanish);
        $this->assertStringContainsString('Todos los derechos reservados.', $spanish);
        foreach (['having trouble', 'Regards', 'Reset Password', 'All rights'] as $english) {
            $this->assertStringNotContainsString($english, $spanish);
        }

        $this->assertStringContainsString('Change password', $mail('en'));
        $this->assertStringContainsString('having trouble', $mail('en'));
    }

    public function test_unknown_email_gets_the_same_answer(): void
    {
        Notification::fake();

        $this->postJson('/api/auth/forgot-password', ['email' => 'nobody@example.com'])->assertOk();

        Notification::assertNothingSent();
    }

    public function test_password_can_be_reset_with_a_valid_token(): void
    {
        $user = User::factory()->create(['email' => 'ana@example.com']);
        $token = Password::createToken($user);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => 'ana@example.com',
            'password' => 'New-password-1',
            'password_confirmation' => 'New-password-1',
        ])->assertOk();

        $this->assertTrue(Hash::check('New-password-1', $user->fresh()->password));
    }

    public function test_a_link_dies_when_the_password_or_the_address_changes(): void
    {
        $reset = fn (string $token, string $email) => $this->postJson('/api/auth/reset-password', [
            'token' => $token, 'email' => $email, 'password' => 'New-password-1', 'password_confirmation' => 'New-password-1',
        ]);
        $user = User::factory()->create(['email' => 'ana@example.com']);
        $token = Password::createToken($user);
        $user->update(['name' => 'Ana']);
        $this->assertTrue(Password::tokenExists($user, $token));
        $user->update(['password' => 'Another-password-2']);
        $reset($token, 'ana@example.com')->assertUnprocessable();

        // Nor does it open the account of whoever has that address next.
        [$token, $invite] = [Password::createToken($user), Password::broker('invites')->createToken($user)];
        $user->update(['email' => 'ana.new@example.com']);
        $next = User::factory()->create(['email' => 'ana@example.com']);
        $this->assertFalse(Password::tokenExists($next, $token));
        $this->assertFalse(Password::broker('invites')->tokenExists($next, $invite));
        $reset($token, 'ana@example.com')->assertUnprocessable();
    }

    public function test_invalid_token_is_rejected(): void
    {
        User::factory()->create(['email' => 'ana@example.com']);

        $this->postJson('/api/auth/reset-password', [
            'token' => 'wrong',
            'email' => 'ana@example.com',
            'password' => 'New-password-1',
            'password_confirmation' => 'New-password-1',
        ])->assertStatus(422);
    }

    public function test_same_answer_when_throttled_or_mail_fails_and_the_link_waits_in_the_outbox(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '', 'mail.mailers.smtp.port' => 587]);
        User::factory()->create(['email' => 'ana@example.com']);

        // Asked twice in a row: the second is throttled, but answers the same.
        foreach ([1, 2] as $try) {
            $this->postJson('/api/auth/forgot-password', ['email' => 'ana@example.com'])
                ->assertOk()->assertJsonPath('message', __('passwords.sent'));
        }
        $this->postJson('/api/auth/forgot-password', ['email' => 'nobody@example.com'])
            ->assertOk()->assertJsonPath('message', __('passwords.sent'));

        $row = OutboxMessage::query()->sole();
        $this->assertSame('password_reset', $row->kind);
        $this->assertNotSame(OutboxMessage::SENT, $row->status, 'The mail could not go out; it waits to be retried.');
        $this->assertNotNull($row->last_error);
    }

    public function test_a_few_links_a_day_per_address(): void
    {
        Notification::fake();
        $user = User::factory()->create(['email' => 'ana@example.com']);

        for ($day = 0; $day < 7; $day++) {
            $this->travel(2)->minutes();
            $this->postJson('/api/auth/forgot-password', ['email' => 'ANA@example.com'])->assertOk();
            $this->postJson('/api/auth/forgot-password', ['email' => 'ana@example.com'])->assertOk();
        }

        Notification::assertSentToTimes($user, PasswordReset::class, 5);
    }

    public function test_after_a_reset_the_invitation_link_no_longer_works(): void
    {
        $user = User::factory()->create(['email' => 'ana@example.com']);
        $invite = Password::broker('invites')->createToken($user);
        $this->postJson('/api/auth/reset-password', [
            'token' => Password::createToken($user), 'email' => 'ana@example.com',
            'password' => 'New-password-1', 'password_confirmation' => 'New-password-1',
        ])->assertOk();

        $this->postJson('/api/auth/reset-password', [
            'token' => $invite, 'email' => 'ana@example.com', 'invite' => true,
            'password' => 'Other-password-1', 'password_confirmation' => 'Other-password-1',
        ])->assertUnprocessable();
    }

    public function test_where_php_runs_inside_apache_the_answer_ends_before_the_email_leaves(): void
    {
        $switches = [];
        $answer = AnswerFirst::for(response()->json(['message' => 'ok']), function (string $name, string $value) use (&$switches) {
            $switches[] = [$name, $value];
        });

        // Not compressed, and with its length: the browser has it all and stops waiting.
        $this->assertSame([['no-gzip', '1']], $switches);
        $this->assertSame(['16', 'close'], [$answer->headers->get('Content-Length'), $answer->headers->get('Connection')]);
        // Elsewhere (here, PHP-FPM, LiteSpeed) the server ends the answer by itself.
        $this->assertFalse(AnswerFirst::for(response()->json([]))->headers->has('Content-Length'));
    }
}
