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
}
