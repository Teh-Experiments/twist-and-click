<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\System\DatabaseStatus;
use App\Support\System\SavedCopies;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use RuntimeException;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** Updating the database after a new version is uploaded: a copy is saved first, and one that fails can be tried again. */
class DatabaseUpdateTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private string $tmp;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tmp = sys_get_temp_dir().'/dm-'.uniqid();
        File::ensureDirectoryExists($this->tmp);
        config(['dance.backup_path' => $this->tmp.'/backups']);
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create(['name' => 'Marta']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->tmp);
        parent::tearDown();
    }

    public function test_updating_saves_a_copy_first(): void
    {
        $status = $this->mock(DatabaseStatus::class);
        $status->shouldReceive('updateRequired')->andReturn(true);
        $status->shouldReceive('pendingMigrations')->andReturn([]);
        $status->shouldReceive('update')->once()->andReturn(['2027_01_01_000001_new']);

        $this->actingAs($this->manager)->postJson('/api/manager/system/update')
            ->assertOk()
            ->assertJsonPath('applied', ['2027_01_01_000001_new'])
            ->assertJsonPath('backup', fn ($n) => str_ends_with($n, '-update.jsonl.gz'));
        $this->assertSame('update', app(SavedCopies::class)->list()[0]['reason']);
    }

    public function test_an_update_stops_when_the_copy_cannot_be_saved_and_says_why(): void
    {
        $status = $this->mock(DatabaseStatus::class);
        $status->shouldReceive('updateRequired')->andReturn(true);
        $status->shouldReceive('pendingMigrations')->andReturn([]);
        $status->shouldNotReceive('update');
        // A file where the folder should be: nothing can be written there.
        File::put($this->tmp.'/taken', '');
        config(['dance.backup_path' => $this->tmp.'/taken/backups']);
        $this->actingAs($this->manager);

        $this->postJson('/api/manager/system/update')->assertStatus(500)
            ->assertJsonPath('message', "Could not save a copy of the database: Cannot create the folder {$this->tmp}/taken/backups.");
        $this->postJson('/api/manager/system/backups')->assertStatus(500)
            ->assertJsonPath('message', "Could not save a copy of the database: Cannot create the folder {$this->tmp}/taken/backups.");
        $this->assertDatabaseMissing('audit_events', ['action' => 'update']);
        $this->assertDatabaseMissing('audit_events', ['action' => 'backup_created']);
    }

    public function test_an_update_that_fails_says_why_and_can_be_tried_again(): void
    {
        $status = $this->mock(DatabaseStatus::class);
        $status->shouldReceive('updateRequired')->andReturn(true);
        $status->shouldReceive('pendingMigrations')->andReturn([]);
        $status->shouldReceive('update')->twice()->andThrow(new RuntimeException('Table rooms is locked'));
        $this->actingAs($this->manager);

        $this->postJson('/api/manager/system/update')->assertStatus(500)
            ->assertJsonPath('message', 'The database could not be updated: Table rooms is locked');
        // Not "already running": the failed try let go of it.
        $this->postJson('/api/manager/system/update')->assertStatus(500);
        $this->assertDatabaseMissing('audit_events', ['action' => 'update']);
        $this->assertCount(2, app(SavedCopies::class)->list());
    }

    public function test_an_update_already_running_is_not_started_again(): void
    {
        Cache::lock('system:update', 600)->get();
        $status = $this->mock(DatabaseStatus::class);
        $status->shouldReceive('updateRequired')->andReturn(true);
        $status->shouldReceive('update')->never();
        $this->actingAs($this->manager)->postJson('/api/manager/system/update')->assertConflict();
        $this->assertSame([], app(SavedCopies::class)->list());
    }
}
