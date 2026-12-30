<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureActiveUser;
use App\Models\User;
use App\Notifications\Invitation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** More than one manager. */
class ManagersTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create(['name' => 'Marta']);
        $this->actingAs($this->manager);
    }

    public function test_a_manager_invites_another(): void
    {
        $this->postJson('/api/manager/managers', ['name' => 'Jon', 'email' => 'jon@example.com', 'current_password' => 'password'])
            ->assertCreated()
            ->assertJsonPath('data.invitation_pending', true)
            ->assertJsonPath('invitation_sent', true);

        $jon = User::query()->where('email', 'jon@example.com')->sole();
        $this->assertTrue($jon->isManager());
        Notification::assertSentTo($jon, Invitation::class, function (Invitation $n) use ($jon) {
            return str_contains(implode(' ', $n->toMail($jon)->introLines), 'made you a manager');
        });

        $this->getJson('/api/manager/managers')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.name', 'Jon')
            ->assertJsonPath('data.1.is_me', true);

        $this->postJson("/api/manager/managers/{$jon->id}/invite")->assertOk();
        $this->postJson('/api/manager/managers', ['name' => 'Dup', 'email' => 'jon@example.com', 'current_password' => 'password'])->assertJsonValidationErrors('email');
    }

    public function test_managers_are_deactivated_but_never_themselves(): void
    {
        $jon = User::factory()->manager()->create();
        $student = User::factory()->create();

        $this->putJson("/api/manager/managers/{$this->manager->id}", ['active' => false])->assertStatus(422);
        $this->putJson("/api/manager/managers/{$jon->id}", ['active' => false])->assertOk()->assertJsonPath('data.active', false);
        $this->putJson("/api/manager/managers/{$student->id}", ['active' => false])->assertNotFound();
        // 0 is "false" too: no way round the rule.
        $this->putJson("/api/manager/managers/{$this->manager->id}", ['active' => 0])->assertStatus(422);
        // A colleague's address is theirs to change, with their password.
        $this->putJson("/api/manager/managers/{$jon->id}", ['email' => 'mine@evil.test'])->assertOk();
        $this->assertNotSame('mine@evil.test', $jon->fresh()->email);

        // A deactivated manager cannot log in.
        $this->postJson('/api/auth/logout');
        $this->postJson('/api/auth/login', ['email' => $jon->email, 'password' => 'password'])->assertStatus(422);
    }

    public function test_a_borrowed_session_cannot_add_a_manager(): void
    {
        $this->postJson('/api/manager/managers', ['name' => 'Eve', 'email' => 'eve@example.com'])->assertJsonValidationErrors('current_password');
        // Not even whether the address is taken.
        $this->postJson('/api/manager/managers', ['name' => 'Eve', 'email' => $this->manager->email, 'current_password' => 'wrong'])
            ->assertJsonValidationErrors('current_password')->assertJsonMissingValidationErrors('email');
        $this->assertDatabaseMissing('users', ['email' => 'eve@example.com']);
    }

    public function test_the_school_always_keeps_an_active_manager(): void
    {
        $other = User::factory()->manager()->create();
        // Deactivated by the other one while their own request was on its way.
        User::query()->whereKey($this->manager->id)->update(['active' => false]);
        $this->withoutMiddleware(EnsureActiveUser::class)
            ->putJson("/api/manager/managers/{$other->id}", ['active' => false])->assertUnprocessable()
            ->assertJsonPath('message', 'The school needs at least one active manager.');
        $this->assertTrue($other->fresh()?->active);
    }
}
