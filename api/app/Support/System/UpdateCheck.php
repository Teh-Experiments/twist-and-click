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
 * when its minisign signature verifies, and the link shown is the download
 * address built into the release.
 */
class UpdateCheck
{
    private const CACHE = 'update-check:latest';

    /**
     * The newer version, or null when this one is the latest, the check is
     * off or the file could not be read. Never waits on the network: a
     * missing answer is fetched after the response, for the next visit.
     *
     * @return array{version: string, url: string|null, notes: string|null}|null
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

        return is_array($latest) && $current !== 'dev' && version_compare($latest['version'], $current, '>')
            ? ['version' => $latest['version'], 'url' => $latest['url'], 'notes' => $latest['notes']]
            : null;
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
                    'url' => $this->downloadUrl($address, $data['url'] ?? null),
                    'notes' => is_string($data['notes'] ?? null) ? mb_substr($data['notes'], 0, 500) : null,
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

    /**
     * The link shown with the notice: the download address built into this
     * release, or else the feed's own link when it is on the feed's host.
     */
    private function downloadUrl(string $address, mixed $url): ?string
    {
        $builtIn = config('dance.download_url');
        if (filled($builtIn)) {
            return (string) $builtIn;
        }

        // Compared as text, and only plain characters: browsers and PHP read
        // "https://evil.example\@school.example/" as two different hosts.
        return is_string($url) && str_starts_with($url, 'https://'.parse_url($address, PHP_URL_HOST).'/')
            && preg_match('/^[\x21-\x7E]+$/', $url) && strpbrk($url, '\\@"<>') === false ? $url : null;
    }
}
