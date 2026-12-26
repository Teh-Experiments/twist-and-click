<?php

namespace Tests\Support;

use App\Models\Setting;
use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

/**
 * The public demo as its visitors use it: the app starts again for each
 * request, as on a server, and each visitor has a browser with its cookies.
 * After a request, the models read the database that request worked on.
 */
abstract class DemoTestCase extends TestCase
{
    /** The example school, made once: every test starts with a copy of it. */
    private static ?string $made = null;

    protected string $folder;

    /** @var array<string, array<string, string>> cookies of each visitor */
    private array $browsers = [];

    /** @var array<string, string> */
    private array $environment = [];

    protected function setUp(): void
    {
        $this->folder = sys_get_temp_dir().'/twist-and-click-demo-'.getmypid();
        (new Filesystem)->deleteDirectory($this->folder);
        mkdir($this->folder.'/copies', recursive: true);
        $this->environment = ['DANCE_DEMO_MODE' => 'true', 'DANCE_DEMO_PATH' => $this->folder];
        foreach ($this->environment as $name => $value) {
            $_ENV[$name] = $_SERVER[$name] = $value;
        }
        if (self::$made !== null) {
            copy(self::$made, $this->folder.'/master.sqlite');
        }
        parent::setUp();
        $this->useLookFile();
        if (self::$made === null) {
            Artisan::call('demo:reset', ['--force' => true]);
            self::$made = $this->folder.'-made.sqlite';
            copy($this->folder.'/master.sqlite', self::$made);
            register_shutdown_function(fn () => @unlink((string) self::$made));
        }
    }

    protected function tearDown(): void
    {
        parent::tearDown();
        foreach (array_keys($this->environment) as $name) {
            unset($_ENV[$name], $_SERVER[$name]);
        }
        (new Filesystem)->deleteDirectory($this->folder);
    }

    /** What the next request would find: the app, started again. */
    protected function restart(): void
    {
        $this->refreshApplication();
        Setting::forget();
        Http::preventStrayRequests();
        $this->useLookFile();
    }

    /**
     * A request from a visitor's browser.
     *
     * @param  array<string, mixed>  $data
     * @return TestResponse<Response>
     */
    protected function visit(string $visitor, string $method, string $url, array $data = []): TestResponse
    {
        $this->restart();
        $answer = $this->call($method, $url, [], $this->browsers[$visitor] ?? [], [], [
            'CONTENT_TYPE' => 'application/json', 'HTTP_ACCEPT' => 'application/json',
        ], $data === [] ? null : (string) json_encode($data));
        foreach ($answer->headers->getCookies() as $cookie) {
            $this->browsers[$visitor][$cookie->getName()] = (string) $cookie->getValue();
            if ($cookie->isCleared()) {
                unset($this->browsers[$visitor][$cookie->getName()]);
            }
        }

        return $answer;
    }

    /** @return TestResponse<Response> */
    protected function tryAs(string $visitor, string $role): TestResponse
    {
        return $this->visit($visitor, 'POST', '/api/auth/demo', ['role' => $role]);
    }

    /** One visitor's cookies put in another's browser. */
    protected function lendCookie(string $from, string $to, string $name): void
    {
        $this->browsers[$to][$name] = $this->browsers[$from][$name];
    }

    /** @return list<string> the files of the visitors' copies */
    protected function copies(): array
    {
        return glob($this->folder.'/copies/*.sqlite') ?: [];
    }

    private function useLookFile(): void
    {
        config(['dance.demo_look_file' => $this->folder.'/look.json']);
    }
}
