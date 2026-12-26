<?php

namespace App\Support\Skins;

use ZipArchive;

/**
 * Reads a skin from an uploaded ZIP without unpacking it: only skin.json,
 * and from fonts/ the files it names and their licences, are taken out, each
 * checked and no bigger than it may be. Whatever else the ZIP holds is left there.
 */
class SkinZip
{
    private const LICENCE = '/^(OFL|LICEN[CS]E)[A-Za-z0-9_-]{0,60}\.txt\z/i';

    private const LICENCE_BYTES = 64 * 1024;

    private const MAX_ENTRIES = 200;

    /** Hosting without PHP's zip extension can still use the skins folder. */
    public static function supported(): bool
    {
        return class_exists(ZipArchive::class);
    }

    /**
     * @return array{manifest: SkinManifest, files: array<string, string>} path in the skin's folder => contents
     *
     * @throws SkinProblem
     */
    public static function read(string $path): array
    {
        $zip = new ZipArchive;
        if ($zip->open($path, ZipArchive::RDONLY) !== true || $zip->numFiles > self::MAX_ENTRIES) {
            throw SkinProblem::because('not_zip');
        }
        try {
            $folder = self::folder($zip);
            $json = (string) $zip->getFromName($folder.'skin.json', SkinManifest::MAX_BYTES + 1);
            $manifest = SkinManifest::parse($json);
            $files = ['skin.json' => $json];
            foreach ($manifest->fontFiles() as $file) {
                $bytes = (string) $zip->getFromName($folder.Skin::FONTS.$file, Skin::FONT_BYTES + 1);
                Skin::checkFont($file, $bytes, strlen($bytes));
                $files[Skin::FONTS.$file] = $bytes;
            }

            return ['manifest' => $manifest, 'files' => $files + self::licences($zip, $folder.Skin::FONTS)];
        } finally {
            $zip->close();
        }
    }

    /** Where skin.json is: at the top, or inside the one folder that was zipped. */
    private static function folder(ZipArchive $zip): string
    {
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);
            if (preg_match('~^([^/\\\\]+/)?skin\.json\z~', $name, $m) && ! str_starts_with($name, '__MACOSX/')) {
                return $m[1] ?? '';
            }
        }
        throw SkinProblem::because('no_manifest');
    }

    /** @return array<string, string> the fonts' licences, which must travel with them */
    private static function licences(ZipArchive $zip, string $fonts): array
    {
        $files = [];
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $name = (string) $zip->getNameIndex($i);
            $file = substr($name, strlen($fonts));
            if (str_starts_with($name, $fonts) && preg_match(self::LICENCE, $file)) {
                $files[Skin::FONTS.$file] = (string) $zip->getFromIndex($i, self::LICENCE_BYTES);
            }
        }

        return $files;
    }
}
