<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoCopies;
use App\Support\Demo\DemoMode;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\DemoTestCase;

/** Each visitor of the public demo works on a copy of the example school that nobody else sees. */
class DemoCopiesTest extends DemoTestCase
{
    public function test_what_one_visitor_changes_nobody_else_sees(): void
    {
        $this->tryAs('ana', 'manager')->assertOk();
        $this->tryAs('ben', 'manager')->assertOk();
        $this->assertCount(2, $this->copies());

        $this->visit('ana', 'POST', '/api/manager/rooms', ['name' => 'Sala de Ana'])->assertCreated();
        $this->visit('ana', 'GET', '/api/manager/rooms')->assertSee('Sala de Ana');
        $this->visit('ben', 'GET', '/api/manager/rooms')->assertOk()->assertDontSee('Sala de Ana');
        $this->tryAs('eva', 'manager');
        $this->visit('eva', 'GET', '/api/manager/rooms')->assertOk()->assertDontSee('Sala de Ana');
        // Nor whoever has not started.
        $this->visit('ana', 'PUT', '/api/manager/settings', ['school_name' => 'De Ana', 'timezone' => 'Europe/Madrid', 'locale' => 'es'])->assertOk();
        $this->visit('ana', 'GET', '/api/session')->assertJsonPath('school.name', 'De Ana');
        $this->visit('nobody', 'GET', '/api/session')->assertJsonPath('school.name', 'Swingeando');
    }

    public function test_a_visitor_stays_in_the_same_copy_in_every_role(): void
    {
        $this->tryAs('ana', 'manager');
        $this->visit('ana', 'POST', '/api/manager/rooms', ['name' => 'Sala de Ana'])->assertCreated();
        $this->visit('ana', 'POST', '/api/auth/logout')->assertNoContent();
        $this->visit('ana', 'GET', '/api/session')->assertJsonPath('user', null);

        $this->tryAs('ana', 'student')->assertOk();
        $this->assertTrue(Room::query()->where('name', 'Sala de Ana')->exists());
        $this->tryAs('ana', 'teacher')->assertOk();
        $this->assertCount(1, $this->copies());
    }

    public function test_a_login_is_only_good_in_its_own_copy(): void
    {
        $this->tryAs('ana', 'manager');
        $this->tryAs('ben', 'student');

        // Ana's session with the name of Ben's copy, and with none.
        $this->lendCookie('ana', 'mixed', (string) config('session.cookie'));
        $this->visit('mixed', 'GET', '/api/session')->assertJsonPath('user', null);
        $this->visit('mixed', 'GET', '/api/manager/rooms')->assertUnauthorized();
        $this->lendCookie('ben', 'mixed', DemoCopies::COOKIE);
        $this->visit('mixed', 'GET', '/api/session')->assertJsonPath('user', null);
        $this->visit('mixed', 'GET', '/api/manager/rooms')->assertUnauthorized();
    }

    public function test_an_unused_copy_is_deleted_and_the_visitor_gets_a_new_one(): void
    {
        $this->tryAs('ana', 'manager');
        $this->tryAs('ben', 'manager');
        $this->visit('ana', 'POST', '/api/manager/rooms', ['name' => 'Sala de Ana'])->assertCreated();
        foreach ($this->copies() as $file) {
            touch($file, time() - 119 * 60);
        }
        // Ben is still here, which counts as using it.
        $this->visit('ben', 'GET', '/api/session')->assertJsonPath('user.role', 'manager');
        foreach ($this->copies() as $file) {
            touch($file, filemtime($file) - 2 * 60);
        }

        $this->restart();
        $this->assertSame(1, app(DemoCopies::class)->clean());
        $this->assertCount(1, $this->copies());
        $this->visit('ben', 'GET', '/api/session')->assertJsonPath('user.role', 'manager');
        $this->visit('ana', 'GET', '/api/session')->assertOk()->assertJsonPath('user', null);
        $this->visit('ana', 'GET', '/api/manager/rooms')->assertUnauthorized();
        $this->tryAs('ana', 'manager')->assertOk();
        $this->visit('ana', 'GET', '/api/manager/rooms')->assertOk()->assertDontSee('Sala de Ana');
    }

    public function test_a_copy_too_old_or_too_big_is_not_opened(): void
    {
        $this->tryAs('ana', 'manager');
        touch($this->copies()[0], time() - 121 * 60);
        $this->visit('ana', 'GET', '/api/manager/rooms')->assertUnauthorized();
        $this->assertCount(0, $this->copies());

        $this->tryAs('ana', 'manager');
        file_put_contents($this->copies()[0], str_repeat("\0", 6_000_000), FILE_APPEND);
        $this->visit('ana', 'GET', '/api/manager/rooms')->assertUnauthorized();
        $this->assertCount(0, $this->copies());
    }

    public function test_the_name_of_a_copy_cannot_lead_to_another_file(): void
    {
        $copies = app(DemoCopies::class);
        $this->assertFalse($copies->exists('../master'));
        $this->assertFalse($copies->exists(str_repeat('a', 40)));
        $this->assertFalse($copies->exists(null));
        $this->assertTrue($copies->exists($copies->create('203.0.113.1')));
    }

    public function test_one_address_opens_a_limited_number_of_copies(): void
    {
        $copies = app(DemoCopies::class);
        for ($i = 0; $i < 20; $i++) {
            $copies->create('203.0.113.1');
        }
        $copies->create('203.0.113.2');

        $this->assertRefused(__('system.demo_many'), fn () => $copies->create('203.0.113.1'));
    }

    public function test_a_full_demo_makes_room_from_copies_left_alone_for_a_while(): void
    {
        config(['dance.demo_max_copies' => 2]);
        $copies = app(DemoCopies::class);
        $copies->create('203.0.113.1');
        $copies->create('203.0.113.2');
        $this->assertRefused(__('system.demo_full'), fn () => $copies->create('203.0.113.3'));

        touch($this->copies()[0], time() - 16 * 60);
        $copies->create('203.0.113.3');
        $this->assertCount(2, $this->copies());
    }

    public function test_the_example_school_itself_cannot_be_changed(): void
    {
        $this->restart();
        $this->assertSame('Swingeando', Setting::current()->school_name);

        $this->expectException(QueryException::class);
        Room::query()->create(['name' => 'For everyone']);
    }

    public function test_the_reset_makes_the_school_again_without_touching_the_installs_own_database(): void
    {
        $this->tryAs('ana', 'manager');
        $this->restart();
        // A file of this test when the tests run on MySQL or MariaDB: one named after their
        // database, in api/, would stay for the next run with what this one wrote.
        if (config('database.connections.sqlite.database') !== ':memory:') {
            config(['database.connections.sqlite.database' => $this->folder.'/own.sqlite']);
            touch($this->folder.'/own.sqlite');
            DB::purge('sqlite');
        }
        $own = DB::connection('sqlite');
        config(['dance.demo_own_connection' => 'sqlite']);
        Artisan::call('migrate', ['--database' => 'sqlite', '--force' => true]);
        $own->table('settings')->insert(['school_name' => 'Real', 'timezone' => 'Europe/Paris', 'locale' => 'fr', 'accent_color' => '#0f766e', 'theme_lock' => 'light']);

        $this->artisan('demo:reset', ['--force' => true])->assertSuccessful();

        $this->assertCount(0, $this->copies());
        $this->assertFileDoesNotExist($this->folder.'/new.sqlite');
        // The name is the example school's; the look is the install's, kept from the first reset.
        $this->assertSame(['Swingeando', 'escenario', '#0f766e', 'light'], array_values(Setting::current()->only(['school_name', 'skin', 'accent_color', 'theme_lock'])));
        $this->assertSame(['manager', 'student', 'teacher'], User::query()->whereIn('email', [DemoMode::MANAGER_EMAIL, DemoMode::STUDENT_EMAIL, DemoMode::TEACHER_EMAIL])
            ->orderBy('role')->toBase()->pluck('role')->all());
        $this->assertSame(['Real'], $own->table('settings')->pluck('school_name')->all());
        $this->assertSame(0, $own->table('users')->count());
        $own->table('settings')->update(['accent_color' => '#ff0000']);

        // Another example school does not get this one's colour, which would hide its skin.
        $this->artisan('demo:reset', ['--force' => true, '--school' => 'cabaret'])->assertSuccessful();
        $this->assertSame(['Cabaret Swing', 'cabaret', null], array_values(Setting::current()->only(['school_name', 'skin', 'accent_color'])));
        $this->assertSame('Berta (demo)', User::query()->where('email', DemoMode::MANAGER_EMAIL)->value('name'));
        $this->artisan('demo:reset', ['--force' => true])->assertSuccessful();
        $this->assertSame('#0f766e', Setting::current()->accent_color);
    }

    public function test_a_reset_that_fails_leaves_the_school_as_it_was(): void
    {
        try {
            app(DemoCopies::class)->rebuild(fn () => throw new \RuntimeException('no'));
            $this->fail('It should have failed.');
        } catch (\RuntimeException) {
        }
        $this->assertSame('Swingeando', Setting::current()->school_name);
        $this->tryAs('ana', 'manager')->assertOk();
    }

    public function test_says_so_while_there_is_no_school_yet(): void
    {
        unlink($this->folder.'/master.sqlite');

        $this->assertRefused(__('system.demo_resetting'), fn () => app(DemoCopies::class)->create('203.0.113.1'));
    }

    public function test_a_calendar_link_finds_its_copy_without_cookies(): void
    {
        $this->tryAs('ana', 'student');
        $url = $this->visit('ana', 'GET', '/api/student/calendar-link')->assertOk()->json('url');
        $path = (string) parse_url($url, PHP_URL_PATH);

        $this->visit('calendar', 'GET', $path)->assertOk()->assertSee('BEGIN:VEVENT');
        $this->visit('calendar', 'GET', '/api/calendar/'.substr($path, -44))->assertNotFound();
    }

    public function test_only_the_cleaning_and_the_nightly_reset_are_scheduled(): void
    {
        $names = array_map(fn ($event) => $event->description, app(Schedule::class)->events());

        $this->assertSame(['demo:clean', 'demo:reset'], $names);
    }

    public function test_an_unknown_school_stops_the_reset(): void
    {
        $this->artisan('demo:reset', ['--force' => true, '--school' => 'nope'])->assertFailed();
        $this->assertSame('Swingeando', Setting::current()->school_name);
    }

    private function assertRefused(string $message, callable $create): void
    {
        try {
            $create();
            $this->fail('It should have been refused.');
        } catch (HttpException $e) {
            $this->assertSame([503, $message], [$e->getStatusCode(), $e->getMessage()]);
        }
    }
}
