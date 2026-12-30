<?php

namespace App\Support\System;

use App\Models\Setting;
use App\Support\Demo\DemoMode;
use App\Support\Security\Minisign;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

/**
 * "A new version is out": once a day the app reads a small public file with
 * the latest version (config dance.update_url) and Settings > System says
 * when it is newer than this one. Only a plain GET with the app's version in
 * the User-Agent; nothing about the school is sent. The school can turn it off.
 * With a release key built in (config dance.update_key) the file only counts
 * when its minisign signature verifies. The link shown is the download address
 * built into this release, never one from the file.
 */
class UpdateCheck
{
    private const CACHE = 'update-check:latest';

    /**
     * The newer version, or null when this one is the latest, the check is
     * off or the file could not be read. Never waits on the network: a
     * missing answer is fetched after the response, for the next visit.
     *
     * `needs_php` is the PHP version it asks for, when this server's is older:
     * with the new files on it, no page would open.
     *
     * @return array{version: string, url: string|null, notes: string|null, needs_php: string|null}|null
     */
    public function newer(): ?array
    {
        // A demo is updated by whoever runs it; each visitor's copy would ask again.
        if (DemoMode::enabled() || ! $this->enabled()) {
            return null;
        }
        if (! Cache::has(self::CACHE)) {
            defer(fn () => $this->refresh());

            return null;
        }
        $latest = Cache::get(self::CACHE);
        $current = (string) config('dance.version');

        if (! is_array($latest) || $current === 'dev' || version_compare($latest['version'], $current, '<=')) {
            return null;
        }
        $php = $latest['php'];

        return [
            'version' => $latest['version'],
            'url' => config('dance.download_url') ?: null,
            'notes' => $latest['notes'],
            'needs_php' => $php !== null && version_compare(PHP_VERSION, $php, '<') ? $php : null,
        ];
    }

    public function enabled(): bool
    {
        return filled(config('dance.update_url')) && (bool) (Setting::loaded()->update_check ?? true);
    }

    /** Reads the file now and keeps the answer (or the failure) for a day. */
    public function refresh(): void
    {
        $latest = false;
        try {
            $address = (string) config('dance.update_url');
            $body = $this->fetch($address);
            if (! $this->signed($address, $body)) {
                throw new RuntimeException('The latest.json signature does not match the release key.');
            }
            $data = json_decode($body, true);
            if (is_array($data) && is_string($data['version'] ?? null) && preg_match('/^\d+\.\d+\.\d+$/', $data['version'])) {
                $latest = [
                    'version' => $data['version'],
                    'notes' => is_string($data['notes'] ?? null) ? mb_substr($data['notes'], 0, 500) : null,
                    'php' => is_string($data['php'] ?? null) && preg_match('/^\d+\.\d+$/', $data['php']) ? $data['php'] : null,
                ];
            }
        } catch (Throwable $e) {
            report($e);
        }
        Cache::put(self::CACHE, $latest, now()->addDay());
    }

    public function forget(): void
    {
        Cache::forget(self::CACHE);
    }

    private function fetch(string $address): string
    {
        return Http::timeout(5)
            ->withUserAgent('TwistAndClick/'.config('dance.version'))
            ->get($address)
            ->throw()
            ->body();
    }

    /** Without a release key (an install built without one) every file is taken. */
    private function signed(string $address, string $body): bool
    {
        $key = config('dance.update_key');
        if (! filled($key)) {
            return true;
        }

        return Minisign::verify($body, $this->fetch($address.'.minisig'), (string) $key);
    }
}
