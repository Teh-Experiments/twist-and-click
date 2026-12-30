<?php

namespace Tests\Feature;

use App\Models\Room;
use App\Models\Setting;
use App\Models\User;
use App\Support\System\HttpsRule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** Settings > System, "Force HTTPS": the rule it writes in the .htaccess of the hosting. */
class HttpsRuleTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private string $tmp;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tmp = sys_get_temp_dir().'/dm-'.uniqid();
        File::ensureDirectoryExists($this->tmp);
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create(['name' => 'Marta']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->tmp);
        parent::tearDown();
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
}
