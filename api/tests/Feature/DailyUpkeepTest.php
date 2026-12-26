<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\System\DailyUpkeep;
use App\Support\System\DatabaseBackup;
use App\Support\System\GuestSessions;
use App\Support\System\OwnFiles;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * What the app does for itself: a copy of the database every day, its secret
 * files closed to other hosting accounts, visitors' sessions kept few, and
 * what Settings > System > Health says about each.
 */
class DailyUpkeepTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    private string $tmp;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tmp = sys_get_temp_dir().'/dm-'.uniqid();
        File::ensureDirectoryExists($this->tmp);
        config(['dance.backup_path' => $this->tmp.'/backups', 'dance.daily_upkeep' => true]);
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create(['name' => 'Marta']);
        $this->travelTo('2027-01-05 10:00:00');
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->tmp);
        parent::tearDown();
    }

    /** @return list<string> the reason of each copy, newest first */
    private function copies(): array
    {
        return array_column(app(DatabaseBackup::class)->list(), 'reason');
    }

    /** @return array<string, mixed> one line of the Health list */
    private function health(string $key): array
    {
        Http::fake(['*' => Http::response('Not found', 404)]);
        $checks = $this->actingAs($this->manager)->getJson('/api/manager/system/health')->assertOk()->json('checks');

        return collect($checks)->firstWhere('key', $key);
    }

    public function test_a_copy_of_the_database_is_saved_once_a_day(): void
    {
        $upkeep = app(DailyUpkeep::class);

        $upkeep->runIfDue();
        $upkeep->runIfDue();
        $this->assertSame(['daily'], $this->copies());

        // The school's day, not the server's: at 23:30 in Madrid it is still the 5th.
        $this->travelTo('2027-01-05 22:30:00');
        $upkeep->runIfDue();
        $this->assertSame(['daily'], $this->copies());
        $this->travelTo('2027-01-05 23:30:00');
        $upkeep->runIfDue();
        $this->assertSame(['daily', 'daily'], $this->copies());
    }

    public function test_the_scheduled_task_does_it_and_without_one_the_first_visit_of_the_day(): void
    {
        $due = collect(app(Schedule::class)->dueEvents(app()))->map(fn ($e) => $e->description)->all();
        $this->assertSame([], array_diff(['upkeep:daily', 'sessions:trim'], $due));
        $this->artisan('schedule:run')->assertSuccessful();
        $this->assertSame(['daily'], $this->copies());

        // A hosting without scheduled tasks: somebody opens the app the next day.
        $this->travel(1)->days();
        $this->actingAs(User::factory()->create())->getJson('/api/student/spots')->assertOk();
        $this->assertSame(['daily', 'daily'], $this->copies());

        // With a scheduled task, visits leave it alone.
        $this->travel(1)->days();
        Cache::forever(SpotAlerts::CRON_SEEN, now()->getTimestamp());
        $this->getJson('/api/student/spots')->assertOk();
        $this->assertCount(2, $this->copies());
    }

    public function test_a_week_of_daily_copies_is_kept_apart_from_the_managers_own(): void
    {
        $backups = app(DatabaseBackup::class);
        $mine = $backups->create('manual');
        for ($day = 0; $day < DatabaseBackup::KEEP_DAILY + 3; $day++) {
            $this->travel(1)->days();
            app(DailyUpkeep::class)->runIfDue();
        }

        $this->assertSame(array_fill(0, DatabaseBackup::KEEP_DAILY, 'daily'), array_slice($this->copies(), 0, DatabaseBackup::KEEP_DAILY));
        // Ten days of them did not push out the one the manager made.
        $this->assertContains($mine, array_column($backups->list(), 'name'));
        $this->assertCount(DatabaseBackup::KEEP_DAILY + 1, $backups->list());
    }

    public function test_the_health_list_says_when_the_copies_stopped_or_stay_on_the_hosting(): void
    {
        // None yet.
        $this->assertSame('fail', $this->health('copies')['state']);

        app(DailyUpkeep::class)->runIfDue();
        // Saved, but all of them where the database is: a lost hosting takes both.
        $this->assertSame(['warn', null], [$this->health('copies')['state'], $this->health('copies')['detail']['last_download']]);

        $name = app(DatabaseBackup::class)->list()[0]['name'];
        $this->post("/api/manager/system/backups/{$name}/download", ['current_password' => 'password'])->assertOk();
        $this->assertSame('ok', $this->health('copies')['state']);

        $this->travel(31)->days();
        app(DailyUpkeep::class)->runIfDue();
        $this->assertSame('warn', $this->health('copies')['state']);

        // The daily copy has stopped: a full disk, say.
        $this->travel(3)->days();
        $this->assertSame('fail', $this->health('copies')['state']);
    }

    public function test_copies_and_secret_files_are_for_the_schools_account_only(): void
    {
        if (PHP_OS_FAMILY === 'Windows') {
            $this->markTestSkipped('Windows has no file modes.');
        }
        $name = app(DatabaseBackup::class)->create('manual');

        $this->assertSame(['0700', '0600'], array_map(
            fn (string $path) => substr(sprintf('%o', fileperms($path)), -4),
            [$this->tmp.'/backups', $this->tmp.'/backups/'.$name],
        ));
        // A developer's own api/.env and log may be open too: only the copy is this test's.
        $listed = fn () => in_array($this->tmp.'/backups/'.$name, $this->health('own_files')['detail']['files'] ?? [], true);
        $this->assertFalse($listed());

        // A copy put there by hand, or the log of a new day: closed on the spot, with nothing to warn about.
        chmod($this->tmp.'/backups/'.$name, 0644);
        $this->assertSame('ok', $this->health('own_files')['state']);
        clearstatcache();
        $this->assertSame('0600', substr(sprintf('%o', fileperms($this->tmp.'/backups/'.$name)), -4));

        // One that stays open is said.
        chmod($this->tmp.'/backups/'.$name, 0644);
        $this->partialMock(OwnFiles::class, fn ($mock) => $mock->shouldReceive('closeAll'));
        $this->assertTrue($listed());
        $this->assertSame('warn', $this->health('own_files')['state']);
    }

    public function test_a_hosting_whose_php_is_shared_by_every_site_is_not_told_to_close_the_files(): void
    {
        if (PHP_OS_FAMILY === 'Windows') {
            $this->markTestSkipped('Windows has no file modes.');
        }
        $name = app(DatabaseBackup::class)->create('manual');
        chmod($this->tmp.'/backups/'.$name, 0644);
        // PHP is not the account that owns the files: "600" would lock the app out of them.
        $this->partialMock(OwnFiles::class, fn ($mock) => $mock->shouldReceive('ours')->andReturn(false));

        $this->assertSame('unknown', $this->health('own_files')['state']);
    }

    public function test_only_the_newest_sessions_of_visitors_are_kept(): void
    {
        config(['session.driver' => 'database']);
        $row = fn (int $n, ?int $user = null) => ['id' => "s{$n}", 'user_id' => $user, 'payload' => '', 'last_activity' => 1_000_000 + $n];
        DB::table('sessions')->insert([$row(0, $this->manager->id), ...array_map($row, range(1, GuestSessions::KEEP + 30))]);

        $this->assertSame(30, app(GuestSessions::class)->trim());

        // The oldest visitors' went; whoever is logged in stays, however long ago they came.
        $this->assertSame(['s0', 's31'], DB::table('sessions')->orderBy('last_activity')->limit(2)->pluck('id')->all());
        $this->assertSame(0, app(GuestSessions::class)->trim());
    }
}
