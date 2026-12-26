<?php

namespace App\Support\Skins;

/**
 * Turns a skin.json into the styles the page wears: the design tokens it
 * changes, scoped by <html data-skin="...">. What a skin leaves out keeps the
 * app's own value, in light and in dark.
 */
class SkinCss
{
    /** Titles and big numbers. */
    private const TITLES = ':is(.font-display, .display-num)';

    /** The small headings over a section. */
    private const LABELS = ':is(.section-title, .section-label)';

    /** The school's colour in both themes: a skin sets it once, under "light". */
    private const BRAND = ['brand', 'brand-foreground'];

    public static function of(Skin $skin): string
    {
        $m = $skin->manifest;
        $root = ":root[data-skin='{$m->id}']";
        $own = ':not([data-accent])';
        $css = self::faces($skin);
        $css .= self::rule($root, [
            '--font-sans' => self::stack($m, $m->fonts['text']),
            '--font-display' => self::stack($m, $m->fonts['titles']),
            '--radius' => $m->corners['size'],
            '--radius-pill' => $m->corners['buttons'],
        ]);
        $css .= self::rule($root.$own, self::tokens($m->light, self::BRAND));
        foreach ([':not(.dark)' => array_diff_key($m->light, array_flip(self::BRAND)), '.dark' => $m->dark] as $theme => $colours) {
            $css .= self::rule($root.$theme, self::tokens(array_diff_key($colours, array_flip(SkinTokens::FOLLOW_ACCENT))));
            $css .= self::rule($root.$theme.$own, self::tokens($colours, SkinTokens::FOLLOW_ACCENT));
        }
        $css .= self::rule("$root ".self::TITLES, self::lettering($m->titles));
        $css .= self::rule("$root ".self::LABELS, self::lettering($m->labels));
        // Inter's alternate letters (cv11, ss01) mean other things in another font.
        if ($m->fonts['text'] !== null && $m->fonts['text'] !== 'Inter') {
            $css .= self::rule("$root body", ['font-feature-settings' => 'normal']);
        }

        return $css;
    }

    /** The CSS font list for one of the skin's fonts; null keeps the app's. */
    public static function stack(SkinManifest $m, ?string $font): ?string
    {
        if ($font === null) {
            return null;
        }
        $family = $m->families[$font] ?? null;

        return $family === null
            ? SkinTokens::APP_FONTS[$font].', '.SkinTokens::FALLBACKS['sans']
            : "'{$m->id} $font', ".SkinTokens::FALLBACKS[$family['fallback']];
    }

    /** Fonts are only declared here: a browser downloads them once a text uses them. */
    private static function faces(Skin $skin): string
    {
        $faces = [];
        foreach ($skin->manifest->families as $name => $family) {
            foreach ($family['files'] as $file) {
                $faces[] = self::rule('@font-face', [
                    'font-family' => "'{$skin->manifest->id} $name'",
                    'font-style' => $file['style'],
                    'font-weight' => $file['weight'],
                    'font-display' => 'swap',
                    'src' => "url('{$skin->fontUrl($file['file'])}') format('woff2')",
                    'unicode-range' => $file['range'],
                ]);
            }
        }

        return implode('', $faces);
    }

    /**
     * @param  array<string, string>  $colours
     * @param  list<string>|null  $only
     * @return array<string, string>
     */
    private static function tokens(array $colours, ?array $only = null): array
    {
        $tokens = [];
        foreach ($colours as $token => $value) {
            if ($only === null || in_array($token, $only, true)) {
                $tokens["--$token"] = in_array($value, SkinTokens::COLOURS, true) ? "var(--$value)" : $value;
            }
        }

        return $tokens;
    }

    /**
     * @param  array{uppercase: bool|null, weight: int|null, spacing: string|null}  $l
     * @return array<string, string|int|null>
     */
    private static function lettering(array $l): array
    {
        return [
            'text-transform' => $l['uppercase'] === null ? null : ($l['uppercase'] ? 'uppercase' : 'none'),
            'font-weight' => $l['weight'],
            'letter-spacing' => $l['spacing'],
        ];
    }

    /** @param  array<string, string|int|null>  $lines */
    private static function rule(string $selector, array $lines): string
    {
        $lines = array_filter($lines, fn ($value) => $value !== null);
        $body = implode('', array_map(fn ($name, $value) => "  $name: $value;\n", array_keys($lines), $lines));

        return $body === '' ? '' : "$selector {\n$body}\n";
    }
}
