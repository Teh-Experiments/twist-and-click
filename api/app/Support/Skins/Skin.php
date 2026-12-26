<?php

namespace App\Support\Skins;

/** One installed skin: a folder with its skin.json, and its fonts and their licences in fonts/. */
class Skin
{
    /** Where the font files are, inside the skin's folder. */
    public const FONTS = 'fonts/';

    public const FONT_BYTES = 1024 * 1024;

    private function __construct(
        public readonly SkinManifest $manifest,
        public readonly string $dir,
        /** Comes with the app, so it cannot be removed. */
        public readonly bool $shipped,
    ) {}

    /** @throws SkinProblem */
    public static function read(string $dir, bool $shipped = false): self
    {
        $json = @file_get_contents("$dir/skin.json", length: SkinManifest::MAX_BYTES + 1);
        if ($json === false) {
            throw SkinProblem::because('no_manifest');
        }
        $skin = new self(SkinManifest::parse($json), $dir, $shipped);
        if ($skin->manifest->id !== basename($dir)) {
            throw SkinProblem::because('folder_name', ['id' => $skin->manifest->id]);
        }
        foreach ($skin->manifest->fontFiles() as $file) {
            $path = "$dir/".self::FONTS.$file;
            self::checkFont($file, (string) @file_get_contents($path, length: 4), (int) @filesize($path));
        }

        return $skin;
    }

    /** @throws SkinProblem when the bytes are not a web font of a sensible size */
    public static function checkFont(string $file, string $start, int $size): void
    {
        if (! str_starts_with($start, 'wOF2') || $size > self::FONT_BYTES) {
            throw SkinProblem::because('bad_font', ['file' => self::FONTS.$file]);
        }
    }

    /** Where a font file is on disk, or null when it is not one of the skin's. */
    public function fontPath(string $file): ?string
    {
        return in_array($file, $this->manifest->fontFiles(), true) ? "$this->dir/".self::FONTS.$file : null;
    }

    /** Its address from the page, which changes with the file so that browsers can keep it. */
    public function fontUrl(string $file): string
    {
        $path = "$this->dir/".self::FONTS.$file;

        return "api/skins/{$this->manifest->id}/$file?v=".substr(md5(@filemtime($path).'-'.@filesize($path)), 0, 8);
    }

    public function css(): string
    {
        return SkinCss::of($this);
    }

    /**
     * What Settings > Appearance shows on its card.
     *
     * @return array{id: string, name: string, description: string|null, css: string, removable: bool, preview: array<string, mixed>}
     */
    public function present(): array
    {
        $about = $this->manifest->description;

        return [
            'id' => $this->manifest->id,
            'name' => $this->manifest->name,
            /** @var string|null */
            'description' => $about[app()->getLocale()] ?? $about['en'] ?? (reset($about) ?: null),
            'css' => $this->css(),
            'removable' => ! $this->shipped,
            'preview' => SkinPreview::of($this->manifest),
        ];
    }
}
