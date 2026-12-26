<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Notifications\StudentInvitation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class StudentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        config(['app.url' => 'https://school.example']);
        $this->actingAs(User::factory()->manager()->create());
    }

    public function test_creating_a_student_sends_an_invitation_link(): void
    {
        Notification::fake();

        $res = $this->postJson('/api/manager/students', ['name' => 'Lola', 'email' => 'lola@example.com', 'phone' => '600 000 000'])
            ->assertCreated()
            ->assertJsonPath('data.invitation_pending', true)
            ->assertJsonPath('invitation_sent', true);

        $student = User::query()->findOrFail($res->json('data.id'));
        $this->assertSame('student', $student->role->value);

        Notification::assertSentTo($student, StudentInvitation::class, function (StudentInvitation $n) use ($student) {
            $url = $n->toMail($student)->actionUrl;

            return str_starts_with($url, 'https://school.example/reset-password?token=') && str_contains($url, 'welcome=1');
        });
    }

    public function test_invited_student_sets_a_password_and_logs_in(): void
    {
        $student = User::factory()->create(['email' => 'lola@example.com', 'invited_at' => now()]);
        $token = Password::broker('invites')->createToken($student);

        // A week-old forgot-password style token would fail; the invitation token is accepted.
        $this->travel(3)->days();
        $this->postJson('/api/auth/reset-password', [
            'token' => $token, 'email' => 'lola@example.com', 'invite' => true,
            'password' => 'My-new-pass-1', 'password_confirmation' => 'My-new-pass-1',
        ])->assertOk();

        $this->assertNull($student->fresh()->invited_at);
        $this->assertTrue(Hash::check('My-new-pass-1', $student->fresh()->password));
    }

    public function test_the_school_sees_who_was_never_invited(): void
    {
        Notification::fake();
        $id = $this->postJson('/api/manager/students', ['name' => 'Lola', 'email' => 'lola@example.com', 'invite' => false])
            ->assertCreated()->assertJsonPath('data.never_invited', true)->json('data.id');
        $this->getJson('/api/manager/students?search=Lola')->assertJsonPath('data.0.never_invited', true);

        $this->postJson('/api/manager/students/invitations', ['ids' => [$id]])->assertOk()->assertJsonPath('sent', 1);
        $this->getJson("/api/manager/students/{$id}")
            ->assertJsonPath('data.never_invited', false)->assertJsonPath('data.invitation_pending', true);

        $token = Password::broker('invites')->createToken(User::query()->findOrFail($id));
        $this->postJson('/api/auth/reset-password', [
            'token' => $token, 'email' => 'lola@example.com', 'invite' => true,
            'password' => 'My-new-pass-1', 'password_confirmation' => 'My-new-pass-1',
        ])->assertOk();
        $this->assertFalse(User::query()->findOrFail($id)->neverInvited());
    }

    public function test_invitation_token_is_not_a_password_reset_token(): void
    {
        $student = User::factory()->create(['email' => 'lola@example.com']);
        $token = Password::broker('invites')->createToken($student);

        $this->postJson('/api/auth/reset-password', [
            'token' => $token, 'email' => 'lola@example.com',
            'password' => 'My-new-pass-1', 'password_confirmation' => 'My-new-pass-1',
        ])->assertStatus(422);
    }

    public function test_student_is_created_even_if_email_is_not_configured(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '', 'mail.mailers.smtp.port' => 587]);

        $this->postJson('/api/manager/students', ['name' => 'Lola', 'email' => 'lola@example.com'])
            ->assertCreated()
            ->assertJsonPath('invitation_sent', false)
            ->assertJsonPath('data.invitation_pending', false);
    }

    public function test_list_search_update_and_deactivate(): void
    {
        Notification::fake();
        User::factory()->create(['name' => 'Lola Flores', 'email' => 'lola@example.com']);
        $pepe = User::factory()->create(['name' => 'Pepe', 'email' => 'pepe@example.com']);

        $this->getJson('/api/manager/students?search=lola')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Lola Flores');

        $this->putJson("/api/manager/students/{$pepe->id}", ['name' => 'Pepe', 'email' => 'pepe@example.com', 'active' => false])
            ->assertJsonPath('data.active', false);
        $this->postJson("/api/manager/students/{$pepe->id}/invite")->assertStatus(422);
    }

    public function test_managers_are_not_students(): void
    {
        $manager = User::factory()->manager()->create();

        $this->getJson("/api/manager/students/{$manager->id}")->assertNotFound();
        $this->getJson('/api/manager/students')->assertJsonCount(0, 'data');
    }
}
