<?php

namespace Tests\Feature;

use App\Models\AuditEvent;
use App\Models\Setting;
use App\Models\User;
use App\Support\Skins\SkinTokens;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;
use ZipArchive;

/** Skins as folders: those that come with the app, and the school's own, by ZIP or copied by hand. */
class SkinsTest extends TestCase
{
    use RefreshDatabase;

    private const FONT = 'wOF2 not really a font';

    private array $base = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en'];

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->dir = storage_path('framework/testing/skins-'.getmypid());
        config(['dance.skins_path' => $this->dir]);
        app()->setLocale('en');
        Setting::query()->create($this->base);
        $this->actingAs(User::factory()->manager()->create(['locale' => 'en']));
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);
        parent::tearDown();
    }

    /** @param  array<string, mixed>  $over */
    private function manifest(array $over = []): string
    {
        return (string) json_encode($over + [
            'format' => 1, 'id' => 'neon', 'name' => 'Neon',
            'description' => ['en' => 'Bright.', 'es' => 'Brillante.'],
            'fonts' => ['titles' => 'Glow', 'families' => ['Glow' => ['files' => [['file' => 'glow.woff2', 'weight' => '400 700', 'range' => 'latin']]]]],
            'corners' => ['size' => '1rem'],
            'light' => ['brand' => '#ff0066', 'stage' => '#101010', 'glow' => '#00ff99', 'secondary' => 'muted'],
            'dark' => ['card' => 'oklch(0.2 0.02 290 / 90%)'],
        ]);
    }

    /** @param  array<string, string>  $files */
    private function zip(array $files): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'skin');
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::OVERWRITE);
        foreach ($files as $name => $bytes) {
            $zip->addFromString($name, $bytes);
        }
        $zip->close();

        return new UploadedFile($path, 'skin.zip', 'application/zip', test: true);
    }

    /** @param  array<string, string>  $files */
    private function import(array $files)
    {
        return $this->post('/api/manager/skins', ['file' => $this->zip($files)], ['Accept' => 'application/json']);
    }

    /** @param  array<string, string>  $files */
    private function copyByHand(string $folder, array $files): void
    {
        File::ensureDirectoryExists("$this->dir/$folder/fonts");
        foreach ($files as $name => $bytes) {
            file_put_contents("$this->dir/$folder/$name", $bytes);
        }
    }

    private function wear(string $skin)
    {
        return $this->putJson('/api/manager/settings', $this->base + ['skin' => $skin]);
    }

    public function test_the_skins_of_the_app_are_listed_and_cannot_be_removed(): void
    {
        $res = $this->getJson('/api/manager/skins')->assertOk()->assertJsonPath('problems', [])->assertJsonPath('can_import', true);
        $skins = collect($res->json('data'))->keyBy('id');
        foreach (File::directories(resource_path('skins')) as $folder) {
            $this->assertFalse($skins[basename($folder)]['removable']);
            $this->deleteJson('/api/manager/skins/'.basename($folder))->assertNotFound();
        }
    }

    public function test_a_skin_from_a_zip_is_worn_by_every_visitor_and_can_be_removed(): void
    {
        // Zipped as a folder, with files the app has no use for.
        $this->import([
            '__MACOSX/skin.json' => 'x', 'my skin/skin.json' => "\xEF\xBB\xBF".$this->manifest(),
            'my skin/fonts/glow.woff2' => self::FONT, 'my skin/fonts/OFL.txt' => 'Licence',
            'my skin/evil.php' => '<?php', 'my skin/fonts/evil.php' => '<?php', 'my skin/OFL.txt' => 'Not with the fonts', '../../evil.php' => '<?php',
        ])->assertCreated()->assertJsonPath('data.id', 'neon')->assertJsonPath('data.removable', true)
            ->assertJsonPath('data.description', 'Bright.')
            ->assertJsonPath('data.preview.stage', '#101010')->assertJsonPath('data.preview.corner', '9999px');
        $this->assertEqualsCanonicalizing(['skin.json', 'fonts/glow.woff2', 'fonts/OFL.txt'], array_map(fn ($f) => $f->getRelativePathname(), File::allFiles("$this->dir/neon")));
        $this->assertCount(1, File::directories($this->dir));

        $this->wear('neon')->assertOk()->assertJsonPath('skin', 'neon');
        auth()->guard('web')->logout();
        $css = $this->getJson('/api/session')->assertJsonPath('school.skin', 'neon')->json('school.skin_css');
        $this->assertStringContainsString("--font-display: 'neon Glow', ui-sans-serif", $css);
        $this->assertSame(1, preg_match("#url\('(api/skins/neon/glow\.woff2\?v=\w{8})'\)#", $css, $m));
        $font = $this->get('/'.$m[1])->assertOk()->assertHeader('Content-Type', 'font/woff2');
        $this->assertStringContainsString('immutable', $font->headers->get('Cache-Control'));
        $this->get('/api/skins/neon/skin.json')->assertNotFound();

        $this->actingAs(User::factory()->manager()->create());
        $this->deleteJson('/api/manager/skins/neon')->assertNoContent();
        $this->getJson('/api/session')->assertJsonPath('school.skin', 'escenario')->assertJsonPath('school.skin_css', null);
        $this->assertSame('escenario', Setting::current()->skin);
        $this->assertEqualsCanonicalizing(['skin_added', 'skin_removed'], AuditEvent::query()->pluck('action')->all());
    }

    public function test_a_skins_colours_become_tokens_and_the_schools_colour_wins(): void
    {
        $css = $this->import(['skin.json' => $this->manifest(), 'fonts/glow.woff2' => self::FONT])->json('data.css');
        $root = ":root[data-skin='neon']";
        $this->assertStringContainsString("$root:not([data-accent]) {\n  --brand: #ff0066;\n}", $css);
        // Light colours stay out of the dark theme, which keeps the app's own.
        $this->assertStringContainsString("$root:not(.dark) {\n  --stage: #101010;\n  --secondary: var(--muted);\n}", $css);
        $this->assertStringContainsString("$root:not(.dark):not([data-accent]) {\n  --glow: #00ff99;\n}", $css);
        $this->assertStringContainsString("$root.dark {\n  --card: oklch(0.2 0.02 290 / 90%);\n}", $css);
    }

    public function test_importing_again_replaces_the_skin_and_a_bad_zip_changes_nothing(): void
    {
        $files = ['skin.json' => $this->manifest(), 'fonts/glow.woff2' => self::FONT];
        $this->import($files)->assertCreated();
        $this->import(['skin.json' => $this->manifest(['name' => 'Neon 2'])] + $files)->assertCreated()->assertJsonPath('data.name', 'Neon 2');
        $this->import(['skin.json' => $this->manifest(['name' => 'Neon 3'])])->assertUnprocessable();
        $this->assertSame(['Neon 2'], collect($this->getJson('/api/manager/skins')->json('data'))->where('removable', true)->pluck('name')->all());
    }

    public function test_a_school_can_change_a_skin_of_the_app_and_go_back(): void
    {
        $id = basename(File::directories(resource_path('skins'))[0]);
        $plain = ['skin.json' => $this->manifest(['id' => $id, 'name' => 'Ours', 'fonts' => []])];
        $this->import($plain)->assertCreated();
        $this->wear($id)->assertOk();
        $this->deleteJson("/api/manager/skins/$id")->assertNoContent();
        $this->getJson('/api/session')->assertJsonPath('school.skin', $id);
        $this->assertStringNotContainsString('#ff0066', $this->getJson('/api/session')->json('school.skin_css'));
    }

    public function test_a_folder_copied_by_hand_works_and_a_wrong_one_says_why(): void
    {
        $this->copyByHand('neon', ['skin.json' => $this->manifest(), 'fonts/glow.woff2' => self::FONT]);
        $this->copyByHand('other', ['skin.json' => $this->manifest(), 'fonts/glow.woff2' => self::FONT]);
        $this->copyByHand('empty', []);
        $res = $this->getJson('/api/manager/skins')->assertOk();
        $this->assertContains('neon', $res->json('data.*.id'));
        $problems = collect($res->json('problems'))->pluck('problem', 'folder');
        $this->assertSame('The folder must be called "neon", like the id in its skin.json.', $problems['other']);
        $this->assertSame('There is no skin.json in it.', $problems['empty']);

        // A worn skin that breaks gives the default look, not a broken page.
        $this->wear('neon')->assertOk();
        unlink("$this->dir/neon/fonts/glow.woff2");
        $this->getJson('/api/session')->assertJsonPath('school.skin', 'escenario');
        $this->getJson('/api/manager/settings')->assertJsonPath('skin', 'escenario');
        $this->wear('neon')->assertJsonValidationErrors('skin');
    }

    /** @return array<string, array{0: array<string, mixed>, 1: string}> */
    public static function badManifests(): array
    {
        return [
            'an address in a colour' => [['light' => ['card' => 'url(https://evil.example/x)']], 'light.card'],
            'css after a colour' => [['light' => ['card' => '#fff; } body { display: none']], 'light.card'],
            'a line break after a colour' => [['light' => ['card' => "#fff\n"]], 'light.card'],
            'a nested function' => [['dark' => ['card' => 'rgb(var(--x))']], 'dark.card'],
            'an unknown colour' => [['light' => ['backgroud' => '#fff']], 'backgroud'],
            'a colour named after itself' => [['light' => ['card' => 'card']], 'light.card'],
            'a colour that is a list' => [['light' => ['card' => ['#fff']]], 'light.card'],
            'colours that are a text' => [['light' => '#fff'], 'light'],
            'a corner that is no length' => [['corners' => ['size' => 'calc(1px)']], 'corners.size'],
            'spacing' => [['titles' => ['spacing' => '1em;']], 'titles.spacing'],
            'a weight' => [['titles' => ['weight' => '700']], 'titles.weight'],
            'capitals' => [['labels' => ['uppercase' => 'yes']], 'labels.uppercase'],
            'an unknown font' => [['fonts' => ['text' => 'Comic Sans']], 'Comic Sans'],
            'a font name' => [['fonts' => ['families' => ["x'; }" => ['files' => []]]]], 'fonts.families'],
            'a font without files' => [['fonts' => ['families' => ['Glow' => []]]], 'fonts.families.Glow.files'],
            'a font file that is a path' => [['fonts' => ['families' => ['Glow' => ['files' => [['file' => '../glow.woff2']]]]]], 'files.0.file'],
            'a font range' => [['fonts' => ['families' => ['Glow' => ['files' => [['file' => 'glow.woff2', 'range' => 'greek']]]]]], 'files.0.range'],
            'an id that is a path' => [['id' => '../neon'], '"id"'],
            'the id of the default look' => [['id' => 'escenario'], 'escenario'],
            'no name' => [['name' => null], '"name"'],
            'no format' => [['format' => null], '"format"'],
            'a newer format' => [['format' => 2], 'newer version'],
        ];
    }

    /** @param  array<string, mixed>  $over */
    #[DataProvider('badManifests')]
    public function test_a_skin_can_only_hold_plain_values(array $over, string $says): void
    {
        $message = $this->import(['skin.json' => $this->manifest($over), 'fonts/glow.woff2' => self::FONT])
            ->assertUnprocessable()->json('errors.file.0');
        $this->assertStringContainsString($says, $message);
        $this->assertDirectoryDoesNotExist($this->dir);
    }

    public function test_files_that_are_not_skins_are_refused(): void
    {
        $said = fn ($res) => $res->assertUnprocessable()->json('errors.file.0');
        $this->assertStringContainsString('cannot be read', $said($this->import(['skin.json' => '{"id": '])));
        $this->assertStringContainsString('no skin.json', $said($this->import(['a/b/skin.json' => $this->manifest()])));
        $this->assertStringContainsString('fonts/glow.woff2', $said($this->import(['skin.json' => $this->manifest(), 'fonts/glow.woff2' => 'MZ'])));
        // Fonts go in fonts/, not beside skin.json.
        $this->assertStringContainsString('fonts/glow.woff2', $said($this->import(['skin.json' => $this->manifest(), 'glow.woff2' => self::FONT])));
        $huge = 'wOF2'.str_repeat('0', 1024 * 1024);
        $this->assertStringContainsString('over 1 MB', $said($this->import(['skin.json' => $this->manifest(), 'fonts/glow.woff2' => $huge])));
        $many = ['skin.json' => $this->manifest(), 'fonts/glow.woff2' => self::FONT];
        for ($i = 0; $i < 199; $i++) {
            $many["notes/$i.txt"] = '';
        }
        $this->assertStringContainsString('not a ZIP', $said($this->import($many)));
        $text = UploadedFile::fake()->createWithContent('skin.zip', 'hello');
        $this->assertStringContainsString('not a ZIP', $said($this->post('/api/manager/skins', ['file' => $text], ['Accept' => 'application/json'])));
        $big = UploadedFile::fake()->create('skin.zip', 2049);
        $this->assertStringContainsString('2 MB', $said($this->post('/api/manager/skins', ['file' => $big], ['Accept' => 'application/json'])));
    }

    public function test_only_managers_change_skins_and_not_in_the_public_demo(): void
    {
        config(['dance.demo_mode' => true]);
        $this->import(['skin.json' => $this->manifest(['fonts' => []])])->assertForbidden();
        $this->deleteJson('/api/manager/skins/neon')->assertForbidden();
        config(['dance.demo_mode' => false]);
        $this->actingAs(User::factory()->create());
        $this->getJson('/api/manager/skins')->assertForbidden();
        $this->import(['skin.json' => $this->manifest(['fonts' => []])])->assertForbidden();
    }

    public function test_every_colour_a_skin_can_set_is_a_token_of_the_app(): void
    {
        $tokens = (string) file_get_contents(base_path('../web/src/styles/tokens.css'));
        foreach (SkinTokens::COLOURS as $name) {
            $this->assertStringContainsString("--$name:", $tokens);
        }
    }
}
