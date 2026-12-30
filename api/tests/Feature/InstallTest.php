<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\DanceClass;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoSchool;
use App\Support\Security\PrivateFiles;
use App\Support\System\Installer;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class InstallTest extends TestCase
{
    private string $dir;

    /** Answers the wizard's requests to its own address. */
    private \Closure $selfRequest;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dir = sys_get_temp_dir().'/dm-install-'.bin2hex(random_bytes(4));
        mkdir($this->dir);

        config([
            'dance.assume_installed' => false,
            'dance.installed_marker' => $this->dir.'/installed.json',
            'dance.install_code_dir' => $this->dir,
        ]);
        file_put_contents($this->dir.'/install-code-test.php', "<?php\n// ABCD-EFGH-JKMN\n");
        // The wizard asks its own address for api/.env: closed, as on a good hosting.
        $this->selfRequest = fn () => Http::response('Not found', 404);
        Http::fake(fn ($request) => ($this->selfRequest)($request));
        $this->app->bind(Installer::class, fn () => new Installer($this->dir.'/.env'));
    }

    protected function tearDown(): void
    {
        // Close the installed school's database first: Windows cannot delete an open file.
        DB::purge('install');
        array_map('unlink', glob($this->dir.'/{*,.env}', GLOB_BRACE) ?: []);
        @rmdir($this->dir);
        parent::tearDown();
    }

    private function payload(array $overrides = []): array
    {
        return array_replace_recursive([
            'db' => ['driver' => 'sqlite', 'database' => $this->dir.'/db.sqlite'],
            'school_name' => 'Swing Madrid',
            'timezone' => 'Europe/Madrid',
            'locale' => 'es',
            'manager_name' => 'Ana',
            'manager_email' => 'ana@example.com',
            'manager_password' => 'Secret-pass-1',
            'setup_code' => 'ABCD-EFGH-JKMN',
        ], $overrides);
    }

    public function test_it_asks_for_every_extension_the_packages_need(): void
    {
        $installed = json_decode((string) file_get_contents(base_path('vendor/composer/installed.json')), true);
        $needed = collect($installed['packages'])->reject(fn (array $p) => in_array($p['name'], $installed['dev-package-names'], true)
            // Only used when the extension it stands in for is missing.
            || str_starts_with($p['name'], 'symfony/polyfill-'))
            ->flatMap(fn (array $p) => array_keys($p['require'] ?? []))
            ->filter(fn (string $name) => str_starts_with($name, 'ext-'))->map(fn (string $name) => substr($name, 4))->unique();

        // PHP is never built without these.
        $always = ['hash', 'json', 'libxml', 'pcre', 'reflection', 'spl', 'date', 'random'];
        $this->assertSame([], $needed->diff($always)->diff(config('dance.required_extensions'))->values()->all());
    }

    public function test_status_lists_requirements_before_install(): void
    {
        $this->getJson('/api/session')->assertJson(['installed' => false]);
        $this->getJson('/api/school/manifest')->assertJsonPath('name', 'Twist and Click');

        $this->getJson('/api/install/status')
            ->assertOk()
            ->assertJsonStructure(['requirements' => [['key', 'ok']]]);
    }

    public function test_api_is_closed_until_installed(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'a@example.com', 'password' => 'x'])
            ->assertStatus(503);
    }

    public function test_install_creates_tables_manager_settings_and_env(): void
    {
        $this->postJson('/api/install', $this->payload())->assertCreated();

        $this->assertFileExists($this->dir.'/installed.json');
        $this->assertSame([], glob($this->dir.'/install-code-*.php'));
        $env = file_get_contents($this->dir.'/.env');
        $this->assertStringContainsString('APP_KEY=base64:', $env);
        $this->assertStringContainsString('DB_CONNECTION=sqlite', $env);
        $this->assertStringContainsString('APP_NAME="Swing Madrid"', $env);
        $this->assertStringContainsString('SESSION_PATH=/', $env);
        // Nothing that is the app's choice: a new version could then never change it.
        preg_match_all('/^([A-Z_]+)=/m', $env, $keys);
        $this->assertSame([
            'APP_NAME', 'APP_KEY', 'APP_URL', 'APP_LOCALE',
            'DB_CONNECTION', 'DB_HOST', 'DB_PORT', 'DB_DATABASE', 'DB_USERNAME', 'DB_PASSWORD',
            'SESSION_PATH', 'MAIL_FROM_ADDRESS', 'MAIL_FROM_NAME',
        ], $keys[1]);

        $manager = User::query()->where('email', 'ana@example.com')->firstOrFail();
        $this->assertSame(Role::Manager, $manager->role);
        $this->assertFalse($manager->neverInvited());
        $this->assertTrue(Hash::check('Secret-pass-1', $manager->password));
        $this->assertSame('Swing Madrid', Setting::current()->school_name);

        // A second run is refused.
        $this->postJson('/api/install', $this->payload())->assertForbidden();
    }

    /** Hosting gives a page half a minute, and making every table can take longer on a slow one. */
    public function test_install_asks_for_more_time_than_a_page_gets(): void
    {
        ini_set('max_execution_time', '30');
        try {
            $this->postJson('/api/install', $this->payload())->assertCreated();
            $this->assertSame('300', (string) ini_get('max_execution_time'));
        } finally {
            set_time_limit(0);
        }
    }

    public function test_in_a_subfolder_the_login_cookie_stays_inside_it(): void
    {
        $this->withServerVariables(['SCRIPT_NAME' => '/classes/api/public/index.php'])
            ->postJson('/api/install', $this->payload())->assertCreated();

        $env = file_get_contents($this->dir.'/.env');
        $this->assertMatchesRegularExpression('#^APP_URL=http://localhost(:\d+)?/classes$#m', $env);
        $this->assertMatchesRegularExpression('#^SESSION_PATH=/classes$#m', $env);
    }

    public function test_install_can_add_the_demo_school(): void
    {
        $this->postJson('/api/install', $this->payload(['demo_data' => true]))->assertCreated();

        $this->assertTrue(app(DemoSchool::class)->isLoaded());
        $this->assertSame(9, DanceClass::query()->count());
        $this->assertSame(24, User::query()->where('role', 'student')->where('email', 'like', '%@'.DemoSchool::EMAIL_DOMAIN)->count());
        $this->assertSame(5, User::query()->where('role', 'teacher')->where('email', 'like', '%@'.DemoSchool::EMAIL_DOMAIN)->count());
    }

    public function test_install_can_add_another_example_school_with_its_skin(): void
    {
        $this->postJson('/api/install', $this->payload(['demo_data' => true, 'demo_school' => 'nope']))
            ->assertUnprocessable()->assertJsonValidationErrors('demo_school');
        $this->postJson('/api/install', $this->payload(['demo_data' => true, 'demo_school' => 'bosque']))->assertCreated();

        $this->assertSame('bosque', Setting::current()->skin);
        $this->assertSame('Swing Madrid', Setting::current()->school_name);
        $this->assertSame(18, DanceClass::query()->count());
    }

    public function test_bad_database_details_give_a_clear_error(): void
    {
        $this->postJson('/api/install', $this->payload([
            'db' => ['driver' => 'mysql', 'host' => '127.0.0.1', 'port' => 1, 'database' => 'x', 'username' => 'x'],
        ]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('db');

        $this->assertFileDoesNotExist($this->dir.'/installed.json');
    }

    public function test_the_database_is_tried_before_the_last_step(): void
    {
        $db = ['driver' => 'mysql', 'host' => '127.0.0.1', 'port' => 1, 'database' => 'x', 'username' => 'x'];
        $this->postJson('/api/install/database', ['setup_code' => 'WRONG', 'db' => $db])->assertJsonValidationErrors('setup_code');
        // In plain words, without the driver's own message.
        $res = $this->postJson('/api/install/database', ['setup_code' => 'ABCD-EFGH-JKMN', 'db' => $db])->assertJsonValidationErrors('db');
        $this->assertStringContainsString('127.0.0.1', $res->json('errors.db.0'));
        $this->assertStringNotContainsString('SQLSTATE', $res->json('errors.db.0'));

        $this->postJson('/api/install/database', ['setup_code' => 'ABCD-EFGH-JKMN', 'db' => $this->payload()['db']])->assertNoContent();
        $this->assertFileDoesNotExist($this->dir.'/installed.json');
    }

    public function test_install_validates_the_form(): void
    {
        $this->postJson('/api/install', $this->payload(['manager_email' => 'not-an-email', 'timezone' => 'Mars/Base']))
            ->assertJsonValidationErrors(['manager_email', 'timezone']);
    }

    public function test_status_writes_a_setup_code_to_a_file(): void
    {
        unlink($this->dir.'/install-code-test.php');

        $this->getJson('/api/install/status')
            ->assertOk()
            ->assertJsonPath('code_folder', 'api/storage/app');

        // A random name, and a PHP file that shows nothing if a hosting serves it.
        $files = glob($this->dir.'/install-code-*.php');
        $this->assertCount(1, $files);
        $this->assertMatchesRegularExpression('#/install-code-[a-z2-9]{10}\.php$#', $files[0]);
        $contents = file_get_contents($files[0]);
        $this->assertStringStartsWith("<?php\n", $contents);
        $this->assertSame(1, preg_match('#^// ([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})$#m', $contents, $m));
        $this->assertSame('', $this->runPhp($files[0]));

        // Asking again keeps the same code, which the wizard accepts.
        $this->getJson('/api/install/status');
        $this->assertSame([$files[0]], glob($this->dir.'/install-code-*.php'));
        $this->postJson('/api/install/code', ['setup_code' => $m[1]])->assertNoContent();
    }

    public function test_install_is_refused_when_the_hosting_serves_private_files(): void
    {
        $this->selfRequest = fn ($request) => str_ends_with($request->url(), '/api/composer.json')
            ? Http::response('{"name": "twist-and-click/api"}')
            : Http::response('<app-root></app-root>');

        $this->postJson('/api/install', $this->payload())->assertStatus(422);
        $this->assertFileDoesNotExist($this->dir.'/installed.json');
    }

    public function test_a_hosting_that_cannot_reach_itself_can_still_install(): void
    {
        $this->selfRequest = fn () => throw new ConnectionException('No route');

        $this->postJson('/api/install', $this->payload())->assertCreated();
    }

    public function test_the_file_with_the_passwords_is_for_the_schools_account_only(): void
    {
        if (PHP_OS_FAMILY === 'Windows') {
            $this->markTestSkipped('Windows has no file modes.');
        }
        $this->postJson('/api/install', $this->payload())->assertCreated();

        // Not for the other accounts of a shared hosting.
        $this->assertSame('0600', substr(sprintf('%o', fileperms($this->dir.'/.env')), -4));
    }

    public function test_a_stranger_cannot_make_the_server_call_an_address(): void
    {
        // Before the school is installed anyone can ask, and name any host as this site's.
        $this->getJson('/api/install/status', ['Host' => '10.0.0.7:6379'])
            ->assertOk()
            ->assertJsonMissing(['key' => 'private']);
        $this->postJson('/api/install/code', ['setup_code' => 'WRONG-CODE'], ['Host' => '10.0.0.7:6379'])->assertStatus(422);
        $this->postJson('/api/install', $this->payload(['setup_code' => 'WRONG-CODE']), ['Host' => '10.0.0.7:6379'])->assertStatus(422);

        Http::assertNothingSent();
    }

    private function runPhp(string $file): string
    {
        return (string) shell_exec(escapeshellarg(PHP_BINARY).' '.escapeshellarg($file).' 2>&1');
    }

    public function test_the_setup_code_can_be_checked_on_its_own(): void
    {
        $this->postJson('/api/install/code', ['setup_code' => ' abcd efgh-jkmn '])->assertNoContent();
        $this->postJson('/api/install/code', ['setup_code' => 'ABCD-EFGH-JKMX'])
            ->assertJsonValidationErrors('setup_code');
        $this->postJson('/api/install/code', [])->assertJsonValidationErrors('setup_code');
    }

    public function test_install_is_refused_without_the_setup_code(): void
    {
        $this->postJson('/api/install', $this->payload(['setup_code' => 'WRONG-CODE']))
            ->assertJsonValidationErrors('setup_code');

        unlink($this->dir.'/install-code-test.php');
        $this->postJson('/api/install', $this->payload())->assertJsonValidationErrors('setup_code');

        $this->assertFileDoesNotExist($this->dir.'/installed.json');
    }

    public function test_the_wizard_never_installs_over_a_school(): void
    {
        $this->postJson('/api/install', $this->payload())->assertCreated();
        // api/storage was deleted: the wizard shows up again, over the same database.
        array_map('unlink', glob($this->dir.'/*.{json,txt}', GLOB_BRACE) ?: []);
        file_put_contents($this->dir.'/install-code-test.php', "<?php\n// ABCD-EFGH-JKMN\n");
        $env = file_get_contents($this->dir.'/.env');

        $res = $this->postJson('/api/install/database', ['setup_code' => 'ABCD-EFGH-JKMN', 'db' => $this->payload()['db']])->assertJsonValidationErrors('db');
        $this->assertStringContainsString('Swing Madrid', $res->json('errors.db.0'));
        $this->postJson('/api/install', $this->payload(['school_name' => 'Other']))->assertJsonValidationErrors('db');
        $this->assertSame('Swing Madrid', DB::connection('install')->table('settings')->value('school_name'));
        $this->assertSame($env, file_get_contents($this->dir.'/.env'));
    }

    public function test_an_install_that_stopped_half_way_can_be_finished(): void
    {
        $this->app->bind(Installer::class, fn () => new Installer($this->dir.'/missing/.env'));
        $this->mock(PrivateFiles::class);
        try {
            app(Installer::class)->install($this->payload()['db'], ['demo_data' => false] + $this->payload(), 'http://localhost');
            $this->fail('It has nowhere to write api/.env.');
        } catch (\Throwable) {
        }
        $this->assertFileDoesNotExist($this->dir.'/installed.json');

        $this->app->bind(Installer::class, fn () => new Installer($this->dir.'/.env'));
        $this->postJson('/api/install', $this->payload(['school_name' => 'Second try']))->assertCreated();
        $this->assertSame('Second try', Setting::query()->sole()->school_name);
        $this->assertFileDoesNotExist($this->dir.'/installing.txt');
    }

    public function test_a_password_with_spaces_around_it_is_kept_as_typed(): void
    {
        $this->postJson('/api/install', $this->payload(['manager_password' => ' Secret-pass-1 ']))->assertCreated();
        $this->assertTrue(Hash::check(' Secret-pass-1 ', User::query()->sole()->password));
    }
}
