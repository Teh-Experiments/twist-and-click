<?php

namespace Tests\Feature;

use App\Support\System\DatabaseBackup;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

/** A copy saved while people use the app holds the data of one moment, not a bit of each. */
class CopyAtOneMomentTest extends TestCase
{
    use RefreshDatabase;

    /**
     * No transaction around this test where it runs: the copy starts its own,
     * and someone else saves through a connection of their own. It deletes what
     * it adds. On SQLite, where it is skipped, the usual one keeps the tables
     * in memory for the tests that follow.
     *
     * @return list<string|null>
     */
    protected function connectionsToTransact(): array
    {
        return in_array(config('database.default'), ['mysql', 'mariadb'], true) ? [] : [config('database.default')];
    }

    public function test_what_someone_saves_while_the_copy_is_read_is_not_in_it(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            $this->markTestSkipped('SQLite lets nobody save while a copy is read.');
        }
        $tmp = sys_get_temp_dir().'/dm-'.uniqid();
        config(['dance.backup_path' => $tmp, 'database.connections.someone-else' => config('database.connections.'.DB::getDefaultConnection())]);
        $added = false;
        // Rooms are read after the first thing the copy asks for.
        DB::listen(function (QueryExecuted $query) use (&$added) {
            if (! $added && str_contains($query->sql, 'migrations')) {
                $added = true;
                DB::connection('someone-else')->table('rooms')->insert(['name' => 'Added meanwhile']);
            }
        });

        try {
            $name = app(DatabaseBackup::class)->create('manual');
            $this->assertTrue($added);
            $this->assertDatabaseHas('rooms', ['name' => 'Added meanwhile']);
            $this->assertStringNotContainsString('Added meanwhile', (string) gzdecode((string) file_get_contents("$tmp/$name")));
        } finally {
            DB::table('rooms')->where('name', 'Added meanwhile')->delete();
            DB::purge('someone-else');
            File::deleteDirectory($tmp);
        }
    }
}
