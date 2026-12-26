<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Support\System\DatabaseStatus;
use App\Support\System\UpdateCheck;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/** Settings > System says when a newer version is out (checked once a day). */
class UpdateCheckTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create();
        config(['dance.version' => '1.0.0', 'dance.update_url' => 'https://example.com/latest.json']);
    }

    public function test_says_when_a_newer_version_is_out_without_waiting_for_it(): void
    {
        Http::fake(['example.com/*' => Http::response([
            'version' => '1.2.0', 'url' => 'https://example.com/download', 'notes' => 'Email outbox.',
        ])]);

        // The first visit does not wait: the file is read after the response.
        $this->actingAs($this->manager)->getJson('/api/manager/system')
            ->assertJsonPath('updates', ['available' => true, 'enabled' => true, 'newer' => null]);
        $this->getJson('/api/manager/system')
            ->assertJsonPath('updates.newer', ['version' => '1.2.0', 'url' => 'https://example.com/download', 'notes' => 'Email outbox.']);

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $r) => $r->header('User-Agent')[0] === 'TwistAndClick/1.0.0');
    }

    public function test_nothing_when_this_is_the_latest_or_the_file_is_wrong(): void
    {
        $check = app(UpdateCheck::class);
        Http::fake(['example.com/*' => Http::sequence()
            ->push(['version' => '1.0.0'])
            ->push(['version' => 'banana'])
            ->push(['version' => '2.0.0', 'url' => 'javascript:alert(1)'])
            ->pushStatus(500)]);

        $check->refresh();
        $this->assertNull($check->newer());
        $check->refresh();
        $this->assertNull($check->newer());
        $check->refresh();
        $this->assertSame(['version' => '2.0.0', 'url' => null, 'notes' => null], $check->newer());
        $check->refresh();
        $this->assertNull($check->newer(), 'A failure is remembered for a day, quietly.');
    }

    public function test_the_school_can_turn_it_off(): void
    {
        Http::fake();
        $this->actingAs($this->manager)->putJson('/api/manager/system/update-check', ['enabled' => false])
            ->assertOk()->assertJsonPath('enabled', false);
        $this->getJson('/api/manager/system')->assertJsonPath('updates.enabled', false);
        $this->getJson('/api/manager/system');

        Http::assertNothingSent();
        $this->assertFalse(Setting::query()->value('update_check'));
    }

    public function test_no_check_without_an_update_address(): void
    {
        Http::fake();
        config(['dance.update_url' => null]);

        $this->actingAs($this->manager)->getJson('/api/manager/system')
            ->assertJsonPath('updates.available', false)
            ->assertJsonPath('updates.newer', null);
        Http::assertNothingSent();
    }

    public function test_with_a_release_key_only_a_signed_file_counts(): void
    {
        $fixtures = base_path('tests/Fixtures/minisign/');
        config(['dance.update_key' => file_get_contents($fixtures.'test.pub')]);
        $json = file_get_contents($fixtures.'latest.json');
        $signature = file_get_contents($fixtures.'latest.json.minisig');
        $check = app(UpdateCheck::class);

        $served = ['latest.json' => $json, 'latest.json.minisig' => $signature];
        Http::fake(function (Request $request) use (&$served) {
            $file = basename($request->url());

            return isset($served[$file]) ? Http::response($served[$file]) : Http::response('', 404);
        });
        $check->refresh();
        $this->assertSame('9.9.9', $check->newer()['version'] ?? null);

        // Someone with the GitHub account but not the key changes the file.
        $served['latest.json'] = str_replace('Signed notes', 'Download from evil.example', $json);
        $check->refresh();
        $this->assertNull($check->newer());

        $served['latest.json'] = $json;
        unset($served['latest.json.minisig']);
        $check->refresh();
        $this->assertNull($check->newer(), 'No signature, no notice.');
    }

    public function test_the_notice_links_to_the_download_address_built_into_the_release(): void
    {
        $check = app(UpdateCheck::class);
        Http::fake(['example.com/*' => Http::sequence()
            ->push(['version' => '2.0.0', 'url' => 'https://evil.example/zip'])
            ->push(['version' => '2.0.0', 'url' => 'https://evil.example/zip'])]);

        $check->refresh();
        $this->assertNull($check->newer()['url'], 'Another host than the feed is not linked.');
        foreach (['https://evil.example\\@example.com/zip', 'https://example.com@evil.example/zip', "https://example.com/\nzip"] as $trick) {
            Http::swap(new Factory);
            Http::fake(['example.com/*' => Http::response(['version' => '2.0.0', 'url' => $trick])]);
            $check->refresh();
            $this->assertNull($check->newer()['url'], $trick);
        }

        config(['dance.download_url' => 'https://twistandclick.example/download']);
        $check->refresh();
        $this->assertSame('https://twistandclick.example/download', $check->newer()['url']);
    }

    public function test_after_going_back_the_files_of_the_later_version_do_not_ask_for_an_update(): void
    {
        // A folder of its own: the real one is shared with the tests running beside this one.
        $folder = sys_get_temp_dir().'/dance-migrations-'.uniqid();
        mkdir("$folder/migrations", recursive: true);
        $first = basename(glob(database_path('migrations/*.php'))[0], '.php');
        $later = '2999_01_01_000001_of_a_later_version';
        copy(database_path("migrations/$first.php"), "$folder/migrations/$first.php");
        file_put_contents("$folder/migrations/$later.php", "<?php\n\nuse Illuminate\\Database\\Migrations\\Migration;\n\nreturn new class extends Migration\n{\n    public function up(): void {}\n};\n");
        $this->app->useDatabasePath($folder);
        $status = function (?array $own): DatabaseStatus {
            config(['dance.migrations' => $own]);

            return $this->app->make(DatabaseStatus::class);
        };

        $this->assertSame([$later], $status(null)->pendingMigrations());
        $back = $status([$first]);
        $this->assertFalse($back->updateRequired());
        $this->assertSame([], $back->update());

        // Updating again, its list names it.
        $again = $status([$first, $later]);
        $this->assertSame([$later], $again->update());
        $this->assertFalse($again->updateRequired());
        (new Filesystem)->deleteDirectory($folder);
    }
}
