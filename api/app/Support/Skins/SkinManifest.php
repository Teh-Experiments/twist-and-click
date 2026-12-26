<?php

namespace App\Support\Skins;

use App\Support\System\Languages;

/**
 * Reads a skin.json and keeps only what the app understands. A skin can come
 * from anyone, so no value reaches the page's styles unless it is a plain
 * colour, length, number or font name: a skin can change how the app looks,
 * never what it does or loads.
 */
class SkinManifest
{
    /** The version of the skin.json format this app reads. */
    public const FORMAT = 1;

    /** The app's own look (tokens.css), which no skin can replace. */
    public const DEFAULT = 'escenario';

    public const MAX_BYTES = 64 * 1024;

    private const MAX_FONT_FILES = 20;

    public const ID = '/^[a-z0-9][a-z0-9-]{1,19}\z/';

    public const FONT_FILE = '/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}\.woff2\z/';

    private const FAMILY = '/^[A-Za-z0-9][A-Za-z0-9 _-]{0,39}\z/';

    private const COLOUR = '~^(\#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|rgba|hsl|hsla|lab|lch|oklab|oklch)\([0-9., %/+-]{5,50}\))\z~i';

    private const LENGTH = '/^\d{1,4}(\.\d{1,3})?(rem|px)\z/';

    private const SPACING = '/^(0|-?0?\.\d{1,3}em)\z/';

    private const RANGE = '/^U\+[0-9A-F?]{1,6}(-[0-9A-F]{1,6})?(, ?U\+[0-9A-F?]{1,6}(-[0-9A-F]{1,6})?)*\z/i';

    /**
     * @param  array<string, string>  $description  by language
     * @param  array{text: string|null, titles: string|null}  $fonts
     * @param  array<string, array{fallback: string, files: list<array{file: string, weight: string, style: string, range: string|null}>}>  $families
     * @param  array{uppercase: bool|null, weight: int|null, spacing: string|null}  $titles
     * @param  array{uppercase: bool|null, weight: int|null, spacing: string|null}  $labels
     * @param  array{size: string|null, buttons: string|null}  $corners
     * @param  array<string, string>  $light
     * @param  array<string, string>  $dark
     */
    private function __construct(
        public readonly string $id,
        public readonly string $name,
        public readonly array $description,
        public readonly array $fonts,
        public readonly array $families,
        public readonly array $titles,
        public readonly array $labels,
        public readonly array $corners,
        public readonly array $light,
        public readonly array $dark,
    ) {}

    /** @throws SkinProblem */
    public static function parse(string $json): self
    {
        // Notepad on Windows can put an invisible mark before the first brace.
        $data = strlen($json) > self::MAX_BYTES ? null : json_decode(preg_replace('/^\xEF\xBB\xBF/', '', $json) ?? '', true);
        if (! is_array($data)) {
            throw SkinProblem::because('not_json');
        }
        if (! is_int($data['format'] ?? null) || $data['format'] < 1) {
            throw self::wrong('format');
        }
        if ($data['format'] > self::FORMAT) {
            throw SkinProblem::because('newer');
        }
        $id = self::text($data, 'id', self::ID) ?? throw self::wrong('id');
        if ($id === self::DEFAULT) {
            throw SkinProblem::because('reserved', ['id' => $id]);
        }
        $families = self::families(self::map($data, 'fonts.families'));

        return new self(
            id: $id,
            name: self::text($data, 'name', '/^[^\p{C}]{1,40}\z/u') ?? throw self::wrong('name'),
            description: array_filter(array_map(
                fn (string $lang) => self::text($data, "description.$lang", '/^[^\p{C}]{1,200}\z/u'),
                array_combine(Languages::ALL, Languages::ALL),
            )),
            fonts: ['text' => self::font($data, 'fonts.text', $families), 'titles' => self::font($data, 'fonts.titles', $families)],
            families: $families,
            titles: self::lettering($data, 'titles'),
            labels: self::lettering($data, 'labels'),
            corners: ['size' => self::text($data, 'corners.size', self::LENGTH), 'buttons' => self::text($data, 'corners.buttons', self::LENGTH)],
            light: self::colours($data, 'light'),
            dark: self::colours($data, 'dark'),
        );
    }

    /** @return list<string> */
    public function fontFiles(): array
    {
        return array_values(array_unique(array_merge(...array_map(
            fn (array $family) => array_column($family['files'], 'file'),
            array_values($this->families),
        ))));
    }

    /**
     * @param  array<mixed>  $raw
     * @return array<string, array{fallback: string, files: list<array{file: string, weight: string, style: string, range: string|null}>}>
     */
    private static function families(array $raw): array
    {
        $families = [];
        $count = 0;
        foreach ($raw as $name => $family) {
            $at = "fonts.families.$name";
            if (! preg_match(self::FAMILY, (string) $name) || ! is_array($family)) {
                throw self::wrong($at);
            }
            $files = [];
            foreach (self::map($family, 'files', $at) as $i => $file) {
                if (! is_array($file) || ++$count > self::MAX_FONT_FILES) {
                    throw self::wrong("$at.files.$i");
                }
                $range = self::text($file, 'range', under: "$at.files.$i", max: 1000);
                if ($range !== null && ! isset(SkinTokens::RANGES[$range]) && ! preg_match(self::RANGE, $range)) {
                    throw self::wrong("$at.files.$i.range");
                }
                $files[] = [
                    'file' => self::text($file, 'file', self::FONT_FILE, "$at.files.$i") ?? throw self::wrong("$at.files.$i.file"),
                    'weight' => self::text($file, 'weight', '/^[1-9]00( [1-9]00)?\z/', "$at.files.$i") ?? '400',
                    'style' => self::text($file, 'style', '/^(normal|italic)\z/', "$at.files.$i") ?? 'normal',
                    'range' => $range === null ? null : (SkinTokens::RANGES[$range] ?? $range),
                ];
            }
            $families[(string) $name] = [
                'fallback' => self::text($family, 'fallback', '/^(sans|serif)\z/', $at) ?? 'sans',
                'files' => $files ?: throw self::wrong("$at.files"),
            ];
        }

        return $families;
    }

    /**
     * @param  array<mixed>  $data
     * @param  array<string, mixed>  $families
     */
    private static function font(array $data, string $at, array $families): ?string
    {
        $name = self::text($data, $at);
        if ($name !== null && ! isset($families[$name]) && ! isset(SkinTokens::APP_FONTS[$name])) {
            throw SkinProblem::because('unknown_font', ['font' => $name, 'at' => $at]);
        }

        return $name;
    }

    /**
     * @param  array<mixed>  $data
     * @return array{uppercase: bool|null, weight: int|null, spacing: string|null}
     */
    private static function lettering(array $data, string $at): array
    {
        $raw = self::map($data, $at);
        $upper = $raw['uppercase'] ?? null;
        $weight = $raw['weight'] ?? null;
        if ($upper !== null && ! is_bool($upper)) {
            throw self::wrong("$at.uppercase");
        }
        if ($weight !== null && (! is_int($weight) || $weight < 100 || $weight > 900)) {
            throw self::wrong("$at.weight");
        }

        return ['uppercase' => $upper, 'weight' => $weight, 'spacing' => self::text($data, "$at.spacing", self::SPACING)];
    }

    /**
     * Each colour is written out, or is the name of another one ("muted").
     *
     * @param  array<mixed>  $data
     * @return array<string, string>
     */
    private static function colours(array $data, string $at): array
    {
        $colours = [];
        foreach (self::map($data, $at) as $token => $value) {
            if (! in_array($token, SkinTokens::COLOURS, true)) {
                throw SkinProblem::because('unknown_colour', ['name' => mb_strimwidth((string) $token, 0, 40, '…'), 'at' => $at]);
            }
            $named = $value !== $token && in_array($value, SkinTokens::COLOURS, true);
            if (! $named && (! is_string($value) || ! preg_match(self::COLOUR, $value))) {
                throw self::wrong("$at.$token");
            }
            $colours[$token] = $value;
        }

        return $colours;
    }

    /**
     * A part of the file that holds others, or nothing when it is left out.
     *
     * @param  array<mixed>  $data
     * @return array<mixed>
     */
    private static function map(array $data, string $at, string $under = ''): array
    {
        $value = data_get($data, $at) ?? [];

        return is_array($value) ? $value : throw self::wrong(ltrim("$under.$at", '.'));
    }

    /**
     * A text in the shape it must have, or null when it is left out.
     *
     * @param  array<mixed>  $data
     */
    private static function text(array $data, string $at, ?string $shape = null, string $under = '', int $max = 200): ?string
    {
        $value = data_get($data, $at);
        if ($value === null) {
            return null;
        }
        if (! is_string($value) || mb_strlen($value) > $max || ($shape !== null && ! preg_match($shape, $value))) {
            throw self::wrong(ltrim("$under.$at", '.'));
        }

        return $value;
    }

    private static function wrong(string $at): SkinProblem
    {
        return SkinProblem::because('wrong_value', ['at' => mb_strimwidth($at, 0, 80, '…')]);
    }
}
