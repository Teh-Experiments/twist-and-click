<?php

namespace Tests\Feature;

use App\Mail\EmailChanged;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_update_their_details(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->putJson('/api/profile', ['name' => 'Ana López', 'email' => $user->email, 'locale' => 'en'])
            ->assertOk()
            ->assertJsonPath('user.name', 'Ana López')
            ->assertJsonPath('user.locale', 'en');
    }

    public function test_a_new_email_needs_the_password_and_the_old_address_is_told(): void
    {
        Mail::fake();
        $user = User::factory()->create(['email' => 'ana@example.com']);

        $this->actingAs($user)->putJson('/api/profile', ['name' => 'Ana', 'email' => 'thief@evil.test'])
            ->assertJsonValidationErrors('current_password');
        $this->putJson('/api/profile', ['name' => 'Ana', 'email' => 'thief@evil.test', 'current_password' => 'wrong'])
            ->assertJsonValidationErrors('current_password');
        $this->assertSame('ana@example.com', $user->fresh()->email);
        Mail::assertNothingSent();

        // Only the case changes: the same address, no password needed.
        $this->putJson('/api/profile', ['name' => 'Ana', 'email' => 'Ana@Example.com'])->assertOk();
        // Nor an alarm about a change of address.
        Mail::assertNothingSent();
        $this->assertDatabaseMissing('audit_events', ['action' => 'email_changed']);

        $this->putJson('/api/profile', ['name' => 'Ana', 'email' => 'ana.lopez@example.com', 'current_password' => 'password'])
            ->assertOk()
            ->assertJsonPath('user.email', 'ana.lopez@example.com');
        Mail::assertSent(EmailChanged::class, fn (EmailChanged $m) => $m->hasTo('Ana@Example.com') && $m->newEmail === 'ana.lopez@example.com');
    }

    public function test_without_an_email_account_the_address_changes_and_no_error_is_logged(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '']); // as the install wizard leaves it
        Exceptions::fake();
        $user = User::factory()->create();

        $this->actingAs($user)->putJson('/api/profile', ['name' => 'Ana', 'email' => 'ana@example.com', 'current_password' => 'password'])->assertOk();

        $this->assertSame('ana@example.com', $user->fresh()->email);
        Exceptions::assertNothingReported();
    }

    public function test_email_must_be_unique(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);
        $user = User::factory()->create();

        $this->actingAs($user)
            ->putJson('/api/profile', ['name' => 'Ana', 'email' => 'taken@example.com', 'current_password' => 'password'])
            ->assertJsonValidationErrors('email');
    }

    public function test_user_cannot_change_their_role(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->putJson('/api/profile', ['name' => 'Ana', 'email' => $user->email, 'role' => 'manager'])
            ->assertOk()
            ->assertJsonPath('user.role', 'student');
    }

    public function test_a_password_from_a_data_leak_is_refused(): void
    {
        config(['dance.leaked_password_check' => true]);
        // "Strong-pass-1" as if it were in the leaked list: its SHA-1 suffix with a count.
        $hash = strtoupper(sha1('Strong-pass-1'));
        Http::preventStrayRequests();
        Http::fake([
            'api.pwnedpasswords.com/range/'.substr($hash, 0, 5) => Http::response(substr($hash, 5).":42\r\n"),
            'api.pwnedpasswords.com/*' => Http::response(''),
        ]);
        $user = User::factory()->create();

        $this->actingAs($user)->putJson('/api/profile/password', [
            'current_password' => 'password', 'password' => 'Strong-pass-1', 'password_confirmation' => 'Strong-pass-1',
        ])->assertJsonValidationErrors('password');

        // Not in the list: fine. Only the first five characters of the hash were sent.
        $this->putJson('/api/profile/password', [
            'current_password' => 'password', 'password' => 'Other-pass-2', 'password_confirmation' => 'Other-pass-2',
        ])->assertNoContent();
        Http::assertSent(fn ($req) => ! str_contains($req->url(), substr($hash, 5)));
    }

    public function test_password_change_requires_the_current_password(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->putJson('/api/profile/password', [
                'current_password' => 'wrong',
                'password' => 'New-password-1',
                'password_confirmation' => 'New-password-1',
            ])
            ->assertJsonValidationErrors('current_password');

        $this->actingAs($user)
            ->putJson('/api/profile/password', [
                'current_password' => 'password',
                'password' => 'New-password-1',
                'password_confirmation' => 'New-password-1',
            ])
            ->assertNoContent();

        $this->assertTrue(Hash::check('New-password-1', $user->fresh()->password));
    }

    public function test_the_profile_does_not_tell_who_is_registered(): void
    {
        User::factory()->create(['email' => 'Taken@Example.com']);
        $user = User::factory()->create(['email' => 'ana@example.com']);
        $save = fn (string $email, ?string $password = null) => $this->actingAs($user)
            ->putJson('/api/profile', ['name' => 'Ana', 'email' => $email] + ($password ? ['current_password' => $password] : []));

        // Without the password, a taken address and a free one get the same answer.
        $this->assertSame($save('free@example.com')->assertUnprocessable()->json(), $save('taken@example.com')->assertUnprocessable()->json());
        // With it, only a few a day.
        for ($i = 0; $i < 5; $i++) {
            $save('taken@example.com', 'password')->assertJsonValidationErrors(['email' => 'taken']);
        }
        $save('free@example.com', 'password')->assertJsonValidationErrors(['email' => __('auth.email_changes')]);
        $save('ana@example.com')->assertOk();
    }

    public function test_a_name_cannot_carry_a_message_or_a_link(): void
    {
        $user = User::factory()->create();
        foreach (["Ana\nYour account is blocked", 'Ana https://evil.example', 'www.evil.example', 'evil.com/login', 'EVIL.COM', 'ana@evil.example'] as $name) {
            $this->actingAs($user)->putJson('/api/profile', ['name' => $name, 'email' => $user->email])->assertJsonValidationErrors('name');
        }
        foreach (['J.Smith', 'Mª.Carmen Ruiz', "Seán O'Brien-López, Jr.", 'MA.JOSE', '李小龙', 'Ana (@ana_dances)'] as $name) {
            $this->putJson('/api/profile', ['name' => $name, 'email' => $user->email])->assertOk()->assertJsonPath('user.name', $name);
        }
        // What is wrong with it cannot be seen, so it is said.
        $this->putJson('/api/profile', ['name' => "Ana\u{202E}Ruiz", 'email' => $user->email])->assertJsonValidationErrors(['name' => __('students.name_hidden_character')]);
        $this->putJson('/api/profile', ['name' => "Ana\u{2028}Ruiz", 'email' => $user->email])->assertJsonValidationErrors(['name' => __('students.plain_name')]);
    }

    public function test_a_new_password_stops_the_calendar_link(): void
    {
        $user = User::factory()->create();
        $path = parse_url($this->actingAs($user)->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $this->get($path)->assertOk();

        $this->putJson('/api/profile/password', ['current_password' => 'password', 'password' => 'Another-pass-1', 'password_confirmation' => 'Another-pass-1'])->assertNoContent();
        $this->get($path)->assertNotFound();
        $this->assertTrue(Hash::check('Another-pass-1', $user->fresh()->password));
    }
}
