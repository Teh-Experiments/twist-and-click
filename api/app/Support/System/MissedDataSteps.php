<?php

namespace App\Support\System;

use Illuminate\Database\Migrations\Migrator;
use Illuminate\Support\Facades\DB;

/**
 * An update can change the data as well as the tables: fill a new column from
 * what was there, say. A copy saved before it has the old data, and the
 * update doesn't run again when the copy is put back. So a migration does
 * that part in a public data() method, called from its up(), and restoring
 * an older copy calls the ones the copy never had.
 */
class MissedDataSteps
{
    private Migrator $migrator;

    public function __construct()
    {
        $this->migrator = app('migrator');
    }

    /**
     * @param  list<string>|null  $had  the migrations the copy was saved with; null when it doesn't say
     * @return int how many steps ran
     */
    public function run(?array $had): int
    {
        if ($had === null) {
            return 0;
        }
        $applied = DB::table('migrations')->pluck('migration')->all();
        $missed = array_diff($applied, $had);
        $files = $this->migrator->getMigrationFiles([database_path('migrations'), ...$this->migrator->paths()]);
        $ran = 0;
        foreach (array_intersect_key($files, array_flip($missed)) as $path) {
            $migration = require $path;
            if (is_object($migration) && method_exists($migration, 'data')) {
                $migration->data();
                $ran++;
            }
        }

        return $ran;
    }
}
