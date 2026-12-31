<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class DatabaseDatesTest extends TestCase
{
    use RefreshDatabase;

    /** A `timestamp` that can't be null needs `useCurrent()`, or MariaDB before 10.10 changes it with the row. */
    public function test_no_date_changes_by_itself(): void
    {
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            $this->markTestSkipped('Only MySQL and MariaDB do it.');
        }
        $moving = DB::table('information_schema.columns')->where('table_schema', DB::getDatabaseName())
            ->where('extra', 'like', '%on update%')->selectRaw("concat(table_name, '.', column_name) as name")->pluck('name');
        $this->assertSame([], $moving->all());
    }

    /** Hosting often leaves the database on local time, where 02:30 doesn't exist the night the clocks go forward. */
    public function test_the_database_is_told_that_the_app_speaks_utc(): void
    {
        foreach (['mysql', 'mariadb'] as $connection) {
            $this->assertSame('+00:00', config("database.connections.$connection.timezone"));
        }
        if (! in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            $this->markTestSkipped('Only MySQL and MariaDB have a time zone of their own.');
        }
        $this->assertSame('+00:00', DB::selectOne('select @@session.time_zone as zone')->zone);
    }

    /** What waited must see what the other one saved, not the data from before its first query. */
    public function test_mysql_and_mariadb_are_set_to_read_committed(): void
    {
        foreach (['mysql', 'mariadb'] as $name) {
            $this->assertSame('READ COMMITTED', config("database.connections.{$name}.isolation_level"), $name);
        }
    }
}
