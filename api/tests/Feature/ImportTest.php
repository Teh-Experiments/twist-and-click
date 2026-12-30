<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** Importing students from a spreadsheet. */
class ImportTest extends TestCase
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
