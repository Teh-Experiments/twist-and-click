<?php

namespace App\Support\System;

use App\Models\Setting;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * The "Force HTTPS" switch in Settings > System. On Apache the app writes the
 * redirect into the .htaccess next to index.html, between two marker lines,
 * and puts it back after an update replaced the file. Laravel also builds
 * its links (emails, calendar feed) with https.
 */
class HttpsRule
{
    public const BEGIN = '# BEGIN Force HTTPS (Settings > System)';

    public const END = '# END Force HTTPS';

    private const RULE = [
        '    RewriteCond %{HTTPS} off',
        // Behind a proxy or load balancer the original scheme comes in this header.
        '    RewriteCond %{HTTP:X-Forwarded-Proto} !https',
        '    RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]',
    ];

    public function __construct(private readonly ?string $file = null) {}

    /** The .htaccess of the app's folder: one level above api/. */
    public function file(): string
    {
        return $this->file ?? dirname(base_path()).'/.htaccess';
    }

    /** Whether the app can change the file (an Apache install from the release zip). */
    public function writable(): bool
    {
        $file = $this->file();

        return is_file($file) && is_writable($file);
    }

    public function enabled(): bool
    {
        return (bool) Setting::loaded()?->force_https;
    }

    /** Writes the rule in, or takes it out. Returns false when the file cannot be changed. */
    public function apply(bool $on): bool
    {
        if (! $this->writable()) {
            return false;
        }
        $text = (string) file_get_contents($this->file());
        $block = implode("\n", ['    '.self::BEGIN, ...($on ? self::RULE : []), '    '.self::END]);

        $pattern = '/^[ \t]*'.preg_quote(self::BEGIN, '/').'.*?'.preg_quote(self::END, '/').'[ \t]*$/ms';
        if (preg_match($pattern, $text)) {
            $new = (string) preg_replace($pattern, $block, $text, 1);
        } else {
            // An older .htaccess without the markers: right after the first "RewriteEngine On".
            $new = (string) preg_replace('/^([ \t]*RewriteEngine On[ \t]*)$/mi', "$1\n\n".$block, $text, 1, $count);
            if ($count === 0) {
                return false;
            }
        }

        return $new === $text || $this->replace($new);
    }

    /** Whole or not at all: with a full disk, half a file would close the whole app. */
    private function replace(string $text): bool
    {
        $file = realpath($this->file()) ?: $this->file();
        $part = $file.'.part';
        if (! is_writable(dirname($file))) {
            return file_put_contents($file, $text) !== false;
        }
        if (@file_put_contents($part, $text) !== strlen($text)) {
            @unlink($part);

            return false;
        }
        chmod($part, fileperms($file) & 0777);

        return rename($part, $file);
    }

    /** Whether the file has the rule now. */
    public function inFile(): bool
    {
        return is_file($this->file()) && str_contains((string) file_get_contents($this->file()), self::RULE[2]);
    }

    /**
     * Puts the rule back when an uploaded version replaced the .htaccess.
     * Checked at most every ten minutes, while people use the app.
     */
    public function ensure(): void
    {
        if (! Cache::add('https-rule:checked', true, 600)) {
            return;
        }
        try {
            if ($this->enabled() && ! $this->inFile()) {
                $this->apply(true);
            }
        } catch (Throwable $e) {
            report($e);
        }
    }
}
