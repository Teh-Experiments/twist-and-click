<?php

namespace App\Support\Demo;

use App\Models\Setting;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Every visitor of the public demo has a school of their own: a copy of one
 * SQLite file, the master, that a reset fills with the example school. The
 * copy is made at the first "Try as" button and its name is kept in an
 * encrypted cookie. It holds the visitor's session and cache too, so
 * nothing of one visitor reaches another and deleting the file deletes it all.
 *
 * Without a copy (the login page) the app reads the master, which it cannot
 * change. The install's own database is never touched.
 */
class DemoCopies
{
    public const COOKIE = 'demo_copy';

    private const CONNECTION = 'demo';

    private const ID_LENGTH = 40;

    /** A copy nobody uses for this long is deleted: as long as a session lasts. */
    private const IDLE_MINUTES = 120;

    /** With every place taken, those left alone for this long make room. */
    private const IDLE_WHEN_FULL_MINUTES = 15;

    /** New copies per address and hour. A whole class may share one. */
    private const PER_ADDRESS = 20;

    /** A copy starts at 1 or 2 MB; one that grows past this is being abused, and is deleted. */
    private const MAX_BYTES = 6_000_000;

    /** The copy this request works on; null on the login page. */
    private ?string $current = null;

    /** Before anything asks the database: read the master, once there is one. */
    public static function readMaster(): void
    {
        if (is_file(self::master())) {
            self::use(self::master(), ['query_only' => 1]);
            // Nobody is logged in without a copy, so there is little to remember and nowhere to write it.
            config(['session.driver' => 'cookie']);
        }
    }

    public function current(): ?string
    {
        return $this->current;
    }

    /** Whether this is the name of a copy that can be used. */
    public function exists(mixed $id): bool
    {
        if (! is_string($id) || preg_match('/^[A-Za-z0-9]{'.self::ID_LENGTH.'}$/', $id) !== 1 || ! is_file($this->path($id))) {
            return false;
        }
        if (filemtime($this->path($id)) < $this->minutesAgo(self::IDLE_MINUTES) || filesize($this->path($id)) > self::MAX_BYTES) {
            $this->delete($this->path($id));

            return false;
        }

        return true;
    }

    /** From here on, this request reads and writes this copy. */
    public function open(string $id): void
    {
        $this->current = $id;
        self::use($this->path($id));
        DB::purge(self::CONNECTION);
        Setting::forget();
        // Whoever already holds the cache (the request limits do) goes on with the copy's.
        Cache::store()->setStore(Cache::store('database')->getStore());
    }

    /** The visitor is still here. */
    public function touch(string $id): void
    {
        touch($this->path($id));
        // PHP would go on giving the time from before.
        clearstatcache();
    }

    /** A new copy for a visitor from this address; its name. */
    public function create(string $address): string
    {
        abort_unless(is_file(self::master()), 503, __('system.demo_resetting'));
        $limit = 'demo-copies|'.$address;
        abort_if(RateLimiter::tooManyAttempts($limit, self::PER_ADDRESS), 503, __('system.demo_many'));
        $this->clean();
        if (count($this->all()) >= config('dance.demo_max_copies')) {
            $this->clean(self::IDLE_WHEN_FULL_MINUTES);
            abort_if(count($this->all()) >= config('dance.demo_max_copies'), 503, __('system.demo_full'));
        }
        RateLimiter::hit($limit, 3600);

        $id = Str::random(self::ID_LENGTH);
        copy(self::master(), $this->path($id));

        return $id;
    }

    /** Deletes the copies nobody uses any more. Returns how many. */
    public function clean(int $idleMinutes = self::IDLE_MINUTES): int
    {
        clearstatcache();
        $old = array_filter($this->all(), fn (string $file) => (int) @filemtime($file) < $this->minutesAgo($idleMinutes));
        array_map(fn (string $file) => $this->delete($file), $old);

        return count($old);
    }

    /**
     * Makes the master again and deletes every copy, which may be of an older
     * version. Visitors go on reading the one before until it is ready.
     *
     * @param  Closure(): void  $fill
     */
    public function rebuild(Closure $fill): void
    {
        if (! is_dir(self::copies())) {
            mkdir(self::copies(), 0775, true);
        }
        $new = config('dance.demo_path').'/new.sqlite';
        file_put_contents($new, '');
        self::use($new);
        DB::purge(self::CONNECTION);
        Setting::forget();
        try {
            $fill();
            DB::statement('vacuum');
            DB::purge(self::CONNECTION);
            rename($new, self::master());
        } finally {
            DB::purge(self::CONNECTION);
            Setting::forget();
            self::readMaster();
        }
        array_map(fn (string $file) => $this->delete($file), $this->all());
    }

    /**
     * A calendar app has no cookie, so in the demo the secret of a calendar
     * link comes after the name of the copy it is in.
     */
    public function calendarToken(string $secret): string
    {
        return $this->current.$secret;
    }

    /** Opens the copy a calendar link names, and gives back the link's own secret. */
    public function openCalendar(string $token): string
    {
        $id = substr($token, 0, self::ID_LENGTH);
        if (DemoMode::enabled() && strlen($token) > self::ID_LENGTH && $this->exists($id)) {
            $this->open($id);

            return substr($token, self::ID_LENGTH);
        }

        return $token;
    }

    /** @param  array<string, int>  $pragmas */
    private static function use(string $file, array $pragmas = []): void
    {
        if (config('database.default') !== self::CONNECTION) {
            config(['dance.demo_own_connection' => config('database.default')]);
        }
        config([
            'database.default' => self::CONNECTION,
            'database.connections.'.self::CONNECTION => [
                'database' => $file,
                'url' => null,
                // It can be lost, so nothing waits for the disk.
                'synchronous' => 'OFF',
                'pragmas' => $pragmas,
            ] + config('database.connections.sqlite'),
        ]);
    }

    private static function master(): string
    {
        return config('dance.demo_path').'/master.sqlite';
    }

    private static function copies(): string
    {
        return config('dance.demo_path').'/copies';
    }

    private function path(string $id): string
    {
        return self::copies()."/{$id}.sqlite";
    }

    /** @return list<string> */
    private function all(): array
    {
        return glob(self::copies().'/*.sqlite') ?: [];
    }

    private function delete(string $file): void
    {
        @unlink($file);
        @unlink($file.'-journal');
    }

    private function minutesAgo(int $minutes): int
    {
        return time() - $minutes * 60;
    }
}
