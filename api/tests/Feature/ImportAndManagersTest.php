<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Notifications\StudentInvitation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Importing students from a spreadsheet, and more than one manager. */
class ImportAndManagersTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en']);
        $this->manager = User::factory()->manager()->create(['name' => 'Marta']);
        $this->actingAs($this->manager);
    }

    public function test_import_creates_new_students_and_skips_the_rest(): void
    {
        User::factory()->create(['email' => 'pepe@example.com']);

        $res = $this->postJson('/api/manager/students/import', ['locale' => 'es', 'rows' => [
            ['name' => 'Lola Flores', 'email' => ' Lola@Example.com ', 'phone' => '600 111 222'],
            ['name' => 'Pepe', 'email' => 'PEPE@example.com'],
            ['name' => 'Lola again', 'email' => 'lola@example.com'],
            ['name' => '', 'email' => 'noname@example.com'],
            ['name' => 'Bad email', 'email' => 'not-an-email'],
            ['name' => 'Ana', 'email' => 'ana@example.com', 'phone' => ''],
        ]])->assertCreated();

        $this->assertCount(2, $res->json('created'));
        $this->assertSame(
            [[1, 'exists'], [2, 'duplicate'], [3, 'invalid'], [4, 'invalid']],
            array_map(fn ($s) => [$s['row'], $s['reason']], $res->json('skipped')),
        );
        $lola = User::query()->where('email', 'lola@example.com')->sole();
        $this->assertSame('600 111 222', $lola->phone);
        $this->assertSame('es', $lola->locale);
        $this->assertSame('student', $lola->role->value);
        Notification::assertNothingSent();
    }

    public function test_a_check_says_what_an_import_would_skip_and_creates_nobody(): void
    {
        User::factory()->create(['email' => 'pepe@example.com']);

        $this->postJson('/api/manager/students/import/check', ['rows' => [
            ['name' => 'Lola', 'email' => 'lola@example.com'],
            ['name' => 'Pepe', 'email' => 'pepe@example.com'],
            ['name' => 'Lola again', 'email' => 'lola@example.com'],
            ['name' => "Two\nlines", 'email' => 'two@example.com'],
            ['name' => ['a list'], 'email' => 'list@example.com'],
            ['name' => 'No dot', 'email' => 'ana@gmailcom'],
        ]])->assertOk()
            ->assertJsonPath('skipped.*.reason', ['exists', 'duplicate', 'invalid', 'invalid', 'invalid']);

        $this->assertDatabaseMissing('users', ['email' => 'lola@example.com']);
    }

    public function test_import_limits(): void
    {
        $this->postJson('/api/manager/students/import', ['rows' => []])->assertJsonValidationErrors('rows');
        $this->actingAs(User::factory()->create())
            ->postJson('/api/manager/students/import', ['rows' => [['name' => 'A', 'email' => 'a@example.com']]])
            ->assertForbidden();
    }

    public function test_invitations_go_out_a_few_at_a_time(): void
    {
        $students = User::factory()->count(3)->create();
        $inactive = User::factory()->inactive()->create();

        $this->postJson('/api/manager/students/invitations', ['ids' => [...$students->pluck('id'), $inactive->id, $this->manager->id]])
            ->assertOk()
            ->assertJson(['sent' => 3, 'failed' => 0]);
        Notification::assertSentTo($students, StudentInvitation::class);
        Notification::assertNotSentTo([$inactive, $this->manager], StudentInvitation::class);

        $this->postJson('/api/manager/students/invitations', ['ids' => range(1, 21)])->assertJsonValidationErrors('ids');
    }

    public function test_a_manager_invites_another(): void
    {
        $this->postJson('/api/manager/managers', ['name' => 'Jon', 'email' => 'jon@example.com', 'current_password' => 'password'])
            ->assertCreated()
            ->assertJsonPath('data.invitation_pending', true)
            ->assertJsonPath('invitation_sent', true);

        $jon = User::query()->where('email', 'jon@example.com')->sole();
        $this->assertTrue($jon->isManager());
        Notification::assertSentTo($jon, StudentInvitation::class, function (StudentInvitation $n) use ($jon) {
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

    public function test_a_long_list_hashes_one_password_nobody_knows(): void
    {
        Hash::spy();
        Hash::shouldReceive('make')->once()->andReturn($hash = password_hash('x', PASSWORD_BCRYPT, ['cost' => 4]));
        Hash::shouldReceive('isHashed')->andReturn(true);
        Hash::shouldReceive('verifyConfiguration')->andReturn(true);
        $rows = array_map(fn (int $i) => ['name' => "Student {$i}", 'email' => "s{$i}@example.com"], range(1, 60));

        $this->postJson('/api/manager/students/import', ['rows' => $rows])->assertCreated()->assertJsonCount(60, 'created');
        $this->assertSame(60, User::query()->where('password', $hash)->count());
    }
}
