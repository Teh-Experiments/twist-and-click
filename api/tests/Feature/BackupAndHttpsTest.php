<?php

namespace Tests\Feature;

use App\Models\AuditEvent;
use App\Models\Event;
use App\Models\EventPoster;
use App\Models\Room;
use App\Models\Setting;
use App\Models\User;
use App\Support\Attendance\AttendanceCache;
use App\Support\System\DatabaseBackup;
use App\Support\System\DatabaseRestore;
use App\Support\System\DatabaseStatus;
use App\Support\System\HttpsRule;
use App\Support\System\SavedCopies;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use RuntimeException;
use Tests\TestCase;

/** Settings > System: database copies (also before every update) and "Force HTTPS". */
class BackupAndHttpsTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    private string $tmp;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tmp = sys_get_temp_dir().'/dm-'.uniqid();
        File::ensureDirectoryExists($this->tmp);
        config(['dance.backup_path' => $this->tmp.'/backups']);
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create(['name' => 'Marta']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->tmp);
        parent::tearDown();
    }

    public function test_a_copy_puts_the_data_back_as_it_was(): void
    {
        Room::query()->create(['name' => 'Sala 1', 'capacity' => 20]);
        $this->actingAs($this->manager)->postJson('/api/manager/system/backups')
            ->assertCreated()
            ->assertJsonPath('data.0.reason', 'manual');
        $name = $this->getJson('/api/manager/system/backups')->assertOk()->json('data.0.name');

        Room::query()->delete();
        Room::query()->create(['name' => 'Sala nueva', 'capacity' => 5]);
        Setting::current()->update(['school_name' => 'Otro nombre']);

        $this->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertOk()->assertJsonPath('saved_before', fn ($n) => str_contains($n, '-restore.'));

        $this->assertSame(['Sala 1'], Room::query()->pluck('name')->all());
        $this->assertSame('Swing BCN', Setting::query()->value('school_name'));
        $this->assertSame('Marta', User::query()->find($this->manager->id)->name);
        $this->assertCount(2, app(SavedCopies::class)->list());
    }

    /** Hosting gives a page half a minute; a copy of a big school, putting it back or an update can take longer. */
    public function test_a_copy_a_restore_and_an_update_ask_for_more_time_than_a_page_gets(): void
    {
        $limitAfter = function (callable $work): string {
            ini_set('max_execution_time', '30');
            try {
                $work();

                return (string) ini_get('max_execution_time');
            } finally {
                set_time_limit(0);
            }
        };
        $copies = app(DatabaseBackup::class);

        $this->assertSame('300', $limitAfter(fn () => $copies->create('manual')));
        $this->assertSame('300', $limitAfter(fn () => app(DatabaseRestore::class)->from(app(SavedCopies::class)->list()[0]['name'])));
        $this->assertSame('300', $limitAfter(fn () => app(DatabaseStatus::class)->update()));
        // The scheduled task has no limit, and keeps none; a hosting that gives more keeps what it gives.
        $copies->create('daily');
        $this->assertSame('0', (string) ini_get('max_execution_time'));
        $this->assertSame('900', $limitAfter(function () use ($copies) {
            ini_set('max_execution_time', '900');
            $copies->create('manual');
        }));
    }

    public function test_a_copy_has_every_row_while_others_are_deleted(): void
    {
        Room::query()->insert(array_map(fn (int $i) => ['name' => "Room $i"], range(1, 250)));
        $last = (int) Room::query()->max('id');
        // Someone deletes ten rooms already copied, between two of the hundreds it is read by.
        $deleted = false;
        DB::listen(function (QueryExecuted $query) use (&$deleted) {
            if (! $deleted && preg_match('/^select .*rooms.*limit 100/i', $query->sql)) {
                $deleted = true;
                DB::table('rooms')->orderBy('id')->limit(10)->pluck('id')->each(fn ($id) => DB::table('rooms')->delete($id));
            }
        });
        $copy = app(DatabaseBackup::class)->create('manual');
        $this->assertTrue($deleted);
        app(DatabaseRestore::class)->from($copy);
        $this->assertSame(250, Room::query()->count());
        $this->assertSame($last, (int) Room::query()->max('id'));
    }

    public function test_what_was_kept_in_memory_goes_with_the_old_data(): void
    {
        $copy = app(DatabaseBackup::class)->create('manual');
        Setting::current()->update(['school_name' => 'Another name']);
        $this->assertSame('Another name', Setting::loaded()->school_name);
        $calls = 0;
        $figures = function () use (&$calls) {
            return app(AttendanceCache::class)->remember('test', function () use (&$calls) {
                return [++$calls];
            });
        };
        $figures();
        $figures();
        $this->assertSame(1, $calls);

        app(DatabaseRestore::class)->from($copy);
        $this->assertSame('Swing BCN', Setting::loaded()->school_name);
        $figures();
        $this->assertSame(2, $calls);
    }

    public function test_restoring_an_older_copy_repeats_what_the_update_did_to_the_data(): void
    {
        Room::query()->create(['name' => 'Sala 1']);
        $copy = app(DatabaseBackup::class)->create('update');

        // An update that renames the rooms, as a later version could.
        $folder = sys_get_temp_dir().'/migrations-'.uniqid();
        mkdir($folder);
        file_put_contents($folder.'/2099_01_01_000001_name_the_rooms.php', <<<'PHP'
            <?php

            return new class extends \Illuminate\Database\Migrations\Migration
            {
                public function up(): void
                {
                    $this->data();
                }

                public function data(): void
                {
                    \Illuminate\Support\Facades\DB::table('rooms')->update(['name' => 'Renamed']);
                }
            };
            PHP);
        app('migrator')->path($folder);
        $this->artisan('migrate', ['--force' => true])->assertSuccessful();
        Room::query()->update(['name' => 'Typed later']);
        $this->actingAs($this->manager);

        $this->postJson("/api/manager/system/backups/{$copy}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertSame('Renamed', Room::query()->sole()->name);

        // A copy saved after the update has it already.
        DB::table('rooms')->update(['name' => 'Something else']);
        $after = app(DatabaseBackup::class)->create('manual');
        $this->postJson("/api/manager/system/backups/{$after}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertSame('Something else', Room::query()->sole()->name);
        File::deleteDirectory($folder);
    }

    public function test_a_copy_leaves_out_the_other_databases_the_same_user_can_see(): void
    {
        $sqlite = DB::getDriverName() === 'sqlite';
        // On MySQL, through another connection: creating a database there would end this test's transaction.
        config(['database.connections.second' => DB::getConfig()]);
        $second = $sqlite ? DB::connection() : DB::connection('second');
        $second->statement($sqlite ? "ATTACH DATABASE ':memory:' AS other_app" : 'CREATE DATABASE IF NOT EXISTS other_app');
        try {
            $second->statement('CREATE TABLE other_app.invoices (number INT)');
            $second->statement('CREATE TABLE other_app.rooms (door INT)');

            $tables = app(DatabaseBackup::class)->tables();
            $this->assertNotContains('invoices', $tables);
            $this->assertCount(1, array_keys($tables, 'rooms', true));
            // Links that let someone in are not kept in a file.
            $this->assertSame([], array_values(array_intersect(['invitation_tokens', 'password_reset_tokens', 'sessions'], $tables)));
            $this->actingAs($this->manager)->postJson('/api/manager/system/backups')->assertCreated();
        } finally {
            if (! $sqlite) {
                $second->statement('DROP DATABASE other_app');
            }
        }
    }

    public function test_a_copy_is_not_for_whoever_finds_a_manager_logged_in(): void
    {
        $name = app(DatabaseBackup::class)->create('manual');
        $this->actingAs($this->manager);

        // Without the manager's password, or with a wrong one: nothing is taken, put back or deleted.
        foreach ([[], ['current_password' => 'not-my-password']] as $typed) {
            $this->postJson("/api/manager/system/backups/{$name}/download", $typed)->assertJsonValidationErrors('current_password');
            $this->postJson("/api/manager/system/backups/{$name}/restore", $typed)->assertJsonValidationErrors('current_password');
            $this->deleteJson("/api/manager/system/backups/{$name}", $typed)->assertJsonValidationErrors('current_password');
        }
        // The old link, which needed only the session, is gone.
        $this->get("/api/manager/system/backups/{$name}")->assertStatus(405);

        $this->assertSame([$name], array_column(app(SavedCopies::class)->list(), 'name'));
        $this->assertSame(0, AuditEvent::query()->whereIn('action', ['backup_downloaded', 'backup_restored', 'backup_deleted'])->count());
    }

    public function test_download_delete_and_only_real_copies(): void
    {
        $name = app(DatabaseBackup::class)->create('manual');

        $password = ['current_password' => 'password'];
        $copy = $this->actingAs($this->manager)->post("/api/manager/system/backups/{$name}/download", $password)
            ->assertOk()
            ->assertHeader('content-type', 'application/gzip');
        $this->assertTrue($copy->headers->hasCacheControlDirective('private'));
        $this->assertTrue($copy->headers->hasCacheControlDirective('no-store'));
        $this->postJson('/api/manager/system/backups/..%2F..%2F.env/download', $password)->assertNotFound();
        $this->postJson('/api/manager/system/backups/backup-20270101-000000-aaaaaa-manual.jsonl.gz/restore', $password)->assertNotFound();

        $this->deleteJson("/api/manager/system/backups/{$name}", $password)->assertNoContent();
        $this->assertSame([], app(SavedCopies::class)->list());

        $this->actingAs(User::factory()->create())->getJson('/api/manager/system/backups')->assertForbidden();
    }

    public function test_keeps_the_last_five_and_the_copy_from_before_the_last_update(): void
    {
        $backups = app(DatabaseBackup::class);
        $beforeUpdate = $backups->create('update');
        // Several in the same second: none overwrites another.
        foreach (range(1, 7) as $i) {
            $backups->create('manual');
        }

        $names = array_column(app(SavedCopies::class)->list(), 'name');
        $this->assertCount(SavedCopies::KEEP + 1, $names);
        $this->assertContains($beforeUpdate, $names);
        $this->assertCount(SavedCopies::KEEP + 1, array_unique($names));
    }

    public function test_a_restored_copy_does_not_bring_back_old_passwords_or_deactivated_managers(): void
    {
        $other = User::factory()->manager()->create(['password' => 'Old-password-1']);
        $name = app(DatabaseBackup::class)->create('manual');
        // After a break-in: new password, the stolen account switched off.
        $other->update(['password' => 'New-password-1', 'active' => false]);
        $this->manager->update(['name' => 'Marta R.']);

        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertOk();

        $other->refresh();
        $this->assertFalse($other->active);
        $this->assertTrue(Hash::check('New-password-1', $other->password));
        $this->assertSame('Marta', $this->manager->fresh()->name, 'Everything else comes back from the copy.');
    }

    public function test_a_copy_moved_to_another_hosting_keeps_its_date(): void
    {
        $this->travelTo('2027-01-05 10:00:00');
        $name = app(DatabaseBackup::class)->create('manual');
        // Uploading it gives the file the date of today.
        touch($this->tmp.'/backups/'.$name, strtotime('2027-03-01 09:00:00 UTC'));

        $this->actingAs($this->manager)->getJson('/api/manager/system/backups')->assertOk()->assertJsonPath('data.0.created_at', '2027-01-05T10:00:00Z');
    }

    public function test_a_calendar_link_changed_since_the_copy_still_works(): void
    {
        $ana = User::factory()->create();
        $this->actingAs($ana)->getJson('/api/student/calendar-link')->assertOk();
        $copy = app(DatabaseBackup::class)->create('manual');
        $new = $this->postJson('/api/student/calendar-link/reset')->assertOk()->json('url');

        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$copy}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertSame($new, $this->actingAs($ana->fresh())->getJson('/api/student/calendar-link')->assertOk()->json('url'));
        $this->get((string) parse_url($new, PHP_URL_PATH))->assertOk();
    }

    public function test_a_copy_cut_short_is_refused_before_anything_is_deleted(): void
    {
        foreach (range(1, 300) as $i) {
            Room::query()->create(['name' => 'Sala '.bin2hex(random_bytes(20)), 'capacity' => $i]);
        }
        $name = app(DatabaseBackup::class)->create('manual');
        $path = $this->tmp.'/backups/'.$name;
        file_put_contents($path, substr((string) file_get_contents($path), 0, intdiv((int) filesize($path), 2)));

        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertStatus(500);
        $this->assertSame(300, Room::query()->count());
        $this->assertDatabaseHas('users', ['name' => 'Marta']);
    }

    public function test_a_file_from_another_app_is_refused_before_anything_is_deleted(): void
    {
        Room::query()->create(['name' => 'Sala 1', 'capacity' => 20]);
        $name = app(DatabaseBackup::class)->create('manual');
        $path = $this->tmp.'/backups/'.$name;
        $lines = (string) gzdecode((string) file_get_contents($path));
        file_put_contents($path, gzencode(str_replace('"app":"twist-and-click"', '"app":"another-app"', $lines, $changed)));
        $this->assertSame(1, $changed);
        Room::query()->update(['name' => 'Sala nueva']);

        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertStatus(500);
        $this->assertSame('Sala nueva', Room::query()->sole()->name);
    }

    /** A school that starts again with the zip of its first install: what later versions added would be left out. */
    public function test_a_copy_from_a_newer_version_is_refused_before_anything_is_deleted(): void
    {
        Room::query()->create(['name' => 'Sala 1', 'capacity' => 20]);
        $name = app(DatabaseBackup::class)->create('manual');
        $path = $this->tmp.'/backups/'.$name;
        $original = (string) gzdecode((string) file_get_contents($path));
        $this->assertStringContainsString('"format":1,', $original);
        Room::query()->update(['name' => 'Sala nueva']);
        // PHP remembers a file's size for the rest of a request; here one test stands for several.
        $save = function (string $text) use ($path) {
            file_put_contents($path, gzencode($text));
            clearstatcache();
        };
        $restore = fn () => $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password']);

        // It went through an update this version does not have.
        $meta = json_decode((string) strtok($original, "\n"), true);
        $later = [...$meta, 'version' => '1.3.0', 'migrations' => [...$meta['migrations'], '2027_06_01_000001_add_floor_to_rooms']];
        $save(json_encode($later).substr($original, (int) strpos($original, "\n")));
        $restore()->assertStatus(500)->assertJsonPath('message', 'Could not put the copy back: '.__('system.copy_newer', ['version' => '1.3.0']));
        $this->assertSame('Sala nueva', Room::query()->sole()->name);

        // Its file is written another way.
        $save(str_replace('"format":1,', '"format":2,', $original));
        $restore()->assertStatus(500);
        $this->assertSame('Sala nueva', Room::query()->sole()->name);
        // Trying again and again saves no copy of now, which would push out the school's own, and logs nothing.
        $this->assertSame([$name], array_column(app(SavedCopies::class)->list(), 'name'));
        $this->assertDatabaseMissing('audit_events', ['action' => 'backup_restored']);

        $save($original);
        $restore()->assertOk();
        $this->assertSame('Sala 1', Room::query()->sole()->name);
    }

    public function test_a_copy_that_fails_half_way_leaves_nothing_in_the_list(): void
    {
        DB::connection()->beforeExecuting(function (string $sql) {
            if (str_contains($sql, 'from "users"') || str_contains($sql, 'from `users`')) {
                throw new RuntimeException('The server stopped');
            }
        });
        try {
            app(DatabaseBackup::class)->create('manual');
            $this->fail('The copy should have failed.');
        } catch (RuntimeException) {
        }

        $this->assertSame([], app(SavedCopies::class)->list());
        $this->assertSame([], File::files($this->tmp.'/backups'));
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

    public function test_force_https_writes_the_rule_and_puts_it_back(): void
    {
        $file = $this->tmp.'/.htaccess';
        copy(base_path('../release/root.htaccess'), $file);
        $this->app->instance(HttpsRule::class, new HttpsRule($file));

        $this->actingAs($this->manager)->getJson('/api/manager/system')
            ->assertJsonPath('https', ['enabled' => false, 'available' => true, 'secure' => false]);
        // Only from an https page, so the certificate is known to work.
        $this->putJson('/api/manager/system/https', ['enabled' => true])->assertJsonValidationErrors('enabled');

        $this->putJson('https://localhost/api/manager/system/https', ['enabled' => true])
            ->assertOk()->assertJsonPath('in_file', true);
        $this->assertStringContainsString('RewriteRule ^ https://', (string) file_get_contents($file));
        $this->assertTrue(Setting::query()->value('force_https'));

        // A new version uploaded over it: the rule comes back while people use the app.
        copy(base_path('../release/root.htaccess'), $file);
        $this->travel(11)->minutes();
        $this->getJson('https://localhost/api/manager/system')->assertOk();
        $this->assertTrue(app(HttpsRule::class)->inFile());

        $this->putJson('https://localhost/api/manager/system/https', ['enabled' => false])->assertOk()->assertJsonPath('in_file', false);
        $this->assertStringContainsString(HttpsRule::BEGIN, (string) file_get_contents($file));
    }

    public function test_a_full_disk_leaves_the_htaccess_as_it_was(): void
    {
        if (! is_writable('/dev/full')) {
            $this->markTestSkipped('No /dev/full here.');
        }
        $file = $this->tmp.'/.htaccess';
        copy(base_path('../release/root.htaccess'), $file);
        $before = (string) file_get_contents($file);
        // What the new text goes to first has no room.
        symlink('/dev/full', $file.'.part');
        $this->assertFalse((new HttpsRule($file))->apply(true));
        $this->assertSame($before, (string) file_get_contents($file));

        chmod($file, 0640);
        $this->assertTrue((new HttpsRule($file))->apply(true));
        $this->assertStringContainsString('RewriteRule ^ https://', (string) file_get_contents($file));
        clearstatcache();
        $this->assertSame([0640, false], [fileperms($file) & 0777, file_exists($file.'.part')]);
    }

    public function test_an_htaccess_with_nowhere_to_put_the_rule_is_left_alone(): void
    {
        $file = $this->tmp.'/.htaccess';
        file_put_contents($file, "Options -Indexes\n");

        $this->assertFalse((new HttpsRule($file))->apply(true));
        $this->assertSame("Options -Indexes\n", (string) file_get_contents($file));
    }

    public function test_a_copy_left_half_way_goes_after_a_day_and_odd_names_are_no_copies(): void
    {
        $copies = app(DatabaseBackup::class);
        $name = $copies->create('manual');
        // A server that stopped while writing one yesterday, and one being written now.
        [$old, $now] = ["{$this->tmp}/backups/backup-20270101-000000-aaaaaa-daily.jsonl.gz.part", "{$this->tmp}/backups/backup-20270102-000000-bbbbbb-daily.jsonl.gz.part"];
        file_put_contents($old, 'half');
        file_put_contents($now, 'half');
        touch($old, time() - 90000);

        $copies->create('manual');

        $this->assertSame([false, true], [file_exists($old), file_exists($now)]);
        $this->assertCount(2, app(SavedCopies::class)->list());
        $this->assertSame("{$this->tmp}/backups/{$name}", app(SavedCopies::class)->path($name));
        // Only names the app gives its copies lead to a file: never out of the folder.
        foreach (['../../.env', basename($now), 'backup-20270101-000000-aaaaaa-manual.jsonl.gz/../x', ''] as $odd) {
            $this->assertNull(app(SavedCopies::class)->path($odd), $odd);
        }
    }

    /** The install guide has schools upload a copy here, and a browser or a person may have changed its name. */
    public function test_a_file_with_another_name_in_the_folder_stops_nothing(): void
    {
        $name = app(DatabaseBackup::class)->create('manual');
        copy("{$this->tmp}/backups/{$name}", "{$this->tmp}/backups/backup-old-school.jsonl.gz");
        copy("{$this->tmp}/backups/{$name}", $twice = "{$this->tmp}/backups/".str_replace('.jsonl.gz', ' (1).jsonl.gz', $name));

        $this->actingAs($this->manager)->getJson('/api/manager/system/backups')->assertOk()->assertJsonPath('data.*.name', [$name]);
        $this->postJson('/api/manager/system/backups')->assertCreated()->assertJsonCount(2, 'data');
        $this->getJson('/api/manager/system')->assertOk();
        Artisan::call('migrate:rollback', ['--step' => 1]);
        $this->postJson('/api/manager/system/update')->assertOk();
        // Not the app's: it doesn't delete them either.
        $this->assertFileExists($twice);
    }

    /** The activity log is there to say what happened, never to stop it. */
    public function test_a_log_that_cannot_be_written_does_not_stop_the_copy(): void
    {
        AuditEvent::creating(fn () => throw new RuntimeException('The table is full'));

        $this->actingAs($this->manager)->postJson('/api/manager/system/backups')->assertCreated();

        $this->assertCount(1, app(SavedCopies::class)->list());
        $this->assertSame(0, AuditEvent::query()->count());
    }

    public function test_an_older_htaccess_gets_the_rule_after_rewrite_engine_on(): void
    {
        $file = $this->tmp.'/.htaccess';
        file_put_contents($file, "<IfModule mod_rewrite.c>\n    RewriteEngine On\n    RewriteRule ^ index.html [L]\n</IfModule>\n");
        $rule = new HttpsRule($file);

        $this->assertTrue($rule->apply(true));
        $text = (string) file_get_contents($file);
        $this->assertLessThan(strpos($text, 'index.html'), strpos($text, 'https://'));
        $this->assertFalse((new HttpsRule($this->tmp.'/missing'))->apply(true));
        $this->actingAs($this->manager)
            ->putJson('/api/manager/system/https', ['enabled' => true])
            ->assertJsonValidationErrors('enabled');
    }

    public function test_a_failed_update_tried_again_keeps_the_copy_from_before_the_first_try(): void
    {
        $backups = app(DatabaseBackup::class);
        config(['dance.version' => '1.0.0']);
        $older = $backups->create('update');
        config(['dance.version' => '2.0.0']);
        $this->travel(1)->minutes();
        $good = $backups->create('update');
        foreach (range(1, 7) as $i) {
            $this->travel(1)->minutes();
            $backups->create('update');
        }

        $names = array_column(app(SavedCopies::class)->list(), 'name');
        $this->assertContains($good, $names);
        $this->assertNotContains($older, $names);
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

    public function test_a_copy_of_another_install_gives_nobody_the_password_of_someone_else(): void
    {
        $this->travelTo('2026-01-10 10:00:00');
        $lola = User::factory()->create(['email' => 'lola@example.com', 'password' => 'Password-of-Lola-1']);
        $ben = User::factory()->create(['email' => 'ben@example.com', 'password' => 'Password-of-Ben-1']);
        $name = app(DatabaseBackup::class)->create('manual');

        // Installed again: the number that was Lola's is somebody else's, and Ben has another one.
        DB::table('users')->where('id', $lola->id)->update(['email' => 'new@example.com', 'password' => Hash::make('Password-of-New-1'), 'created_at' => '2027-01-01 10:00:00']);
        $ben->update(['email' => 'ben.new@example.com', 'password' => 'Password-of-Ben-2']);
        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertOk();

        $this->assertTrue(Hash::check('Password-of-Lola-1', User::query()->where('email', 'lola@example.com')->sole()->password));
        // Ben, who only changed his email since, keeps the password he has today.
        $this->assertTrue(Hash::check('Password-of-Ben-2', User::query()->where('email', 'ben@example.com')->sole()->password));
    }

    public function test_long_rows_are_put_back_a_few_at_a_time(): void
    {
        foreach (range(1, 5) as $i) {
            $event = Event::query()->create(['name' => "Party {$i}", 'kind' => 'social']);
            EventPoster::query()->create(['event_id' => $event->id, 'image' => bin2hex(random_bytes(200_000)), 'fingerprint' => 'x']);
        }
        $name = app(DatabaseBackup::class)->create('manual');
        $longest = 0;
        DB::listen(function ($query) use (&$longest) {
            $longest = max($longest, array_sum(array_map(fn ($b) => strlen((string) $b), $query->bindings)));
        });
        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertSame(5, EventPoster::query()->count());
        $this->assertLessThan(1_100_000, $longest);
    }

    public function test_the_oldest_copy_can_be_put_back(): void
    {
        $oldest = app(DatabaseBackup::class)->create('manual');
        foreach (range(2, SavedCopies::KEEP) as $i) {
            // Names go by the second: without this, which one is the oldest is chance.
            $this->travel(1)->seconds();
            app(DatabaseBackup::class)->create('manual');
        }
        $this->travel(1)->seconds();
        Room::query()->create(['name' => 'Sala 2']);

        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$oldest}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertDatabaseMissing('rooms', ['name' => 'Sala 2']);
        $this->assertContains($oldest, array_column(app(SavedCopies::class)->list(), 'name'));
    }

    public function test_an_address_that_passed_to_someone_else_since_does_not_swap_their_passwords(): void
    {
        $this->travelTo('2026-01-01 10:00:00');
        $owner = User::factory()->manager()->create(['email' => 'info@school.example', 'password' => 'Password-of-owner-1']);
        $this->travelTo('2026-02-01 10:00:00');
        $student = User::factory()->create(['email' => 'lola@home.example', 'password' => 'Password-of-Lola-1']);
        $this->travelBack();
        $name = app(DatabaseBackup::class)->create('manual');
        $owner->update(['email' => 'owner@home.example']);
        $student->update(['email' => 'info@school.example', 'password' => 'Password-of-Lola-2']);

        $this->actingAs($this->manager)->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertTrue(Hash::check('Password-of-owner-1', (string) $owner->fresh()?->password));
        $this->assertTrue(Hash::check('Password-of-Lola-2', (string) $student->fresh()?->password));
    }

    public function test_a_student_with_a_managers_old_address_does_not_get_their_account(): void
    {
        $this->manager->update(['email' => 'info@school.example', 'password' => 'Password-of-Marta-1']);
        $name = app(DatabaseBackup::class)->create('manual');
        // Another install, where that address is a student's.
        User::query()->delete();
        User::factory()->create(['email' => 'info@school.example', 'password' => 'Password-of-Lola-1']);

        app(DatabaseRestore::class)->from($name);
        $this->assertTrue(Hash::check('Password-of-Marta-1', User::query()->where('email', 'info@school.example')->sole()->password));
    }
}
