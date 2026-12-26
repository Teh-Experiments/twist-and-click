<?php

namespace App\Support\System;

/**
 * The setup code that guards the install wizard. Before installation the app
 * writes a random code to a file on the server, and the wizard only installs
 * for someone who types it: whoever uploaded the files can read it in the
 * hosting File Manager, a stranger who finds the address cannot.
 *
 * The file has a random name (install-code-<random>.php) and is a PHP file
 * that prints nothing, so even on a hosting that ignores api/.htaccess a
 * scanner can neither guess its address nor read the code from the web.
 */
class InstallCode
{
    /** No 0/O, 1/I/L: easy to read and type. */
    private const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    /** The folder the school opens, as seen from the app's main folder. */
    public const DISPLAY_FOLDER = 'api/storage/app';

    private const PATTERN = '/\b([A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4})\b/';

    /** Creates the code file if it is missing. False when it cannot be written. */
    public function ensure(): bool
    {
        if ($this->current() !== null) {
            return true;
        }

        $dir = $this->dir();
        if (! is_dir($dir) || ! is_writable($dir)) {
            return false;
        }

        $contents = "<?php\n"
            ."// Twist and Click setup code. Type it in the setup page:\n"
            .'// '.implode('-', str_split($this->random(12), 4))."\n"
            ."http_response_code(404);\n";

        return file_put_contents($dir.'/install-code-'.strtolower($this->random(10)).'.php', $contents) !== false;
    }

    /** Does the typed code match? Case, spaces and dashes do not matter. */
    public function matches(?string $given): bool
    {
        $code = $this->current();

        return $code !== null && $given !== null && hash_equals(self::normalize($code), self::normalize($given));
    }

    /** Removes the file once the school is installed. */
    public function forget(): void
    {
        // install-code.txt: where older versions kept it.
        foreach ([...$this->files(), $this->dir().'/install-code.txt'] as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }
    }

    private function current(): ?string
    {
        foreach ($this->files() as $file) {
            if (preg_match(self::PATTERN, (string) file_get_contents($file), $m)) {
                return $m[1];
            }
        }

        return null;
    }

    /** @return list<string> */
    private function files(): array
    {
        return glob($this->dir().'/install-code-*.php') ?: [];
    }

    private function dir(): string
    {
        return rtrim((string) config('dance.install_code_dir'), '/');
    }

    private function random(int $length): string
    {
        $chars = '';
        for ($i = 0; $i < $length; $i++) {
            $chars .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
        }

        return $chars;
    }

    private static function normalize(string $code): string
    {
        return strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', $code));
    }
}
