<?php

namespace App\Support\Skins;

/**
 * The small picture of a skin on its card: the colours of its stage, button,
 * page and pastels, taken from the skin or, where it leaves one out, from
 * the app's own look (web/src/styles/tokens.css).
 */
class SkinPreview
{
    private const LIGHT = [
        'brand' => '#6d28d9', 'background' => '#fbf8f3',
        'peach-strong' => '#fbd38d', 'pink-strong' => '#f5b5cb', 'mint-strong' => '#a6e7c4',
    ];

    private const DARK = ['background' => '#141118'];

    /**
     * @return array{stage: string, brand: string, page: string, pastels: list<string>, dark_stage: string, dark_page: string, dark_brand: string, font: string, upper: bool, corner: string}
     */
    public static function of(SkinManifest $m): array
    {
        $light = fn (string $token, string $else = '') => self::colour($m->light, $token) ?? self::LIGHT[$token] ?? $else;
        $dark = fn (string $token, string $else = '') => self::colour($m->dark, $token) ?? self::DARK[$token] ?? $else;
        $brand = $light('brand');
        $darkBrand = $dark('brand', $brand);

        return [
            'stage' => $light('stage', "oklch(from $brand min(calc(l * 0.14 + 0.138), 0.2) calc(c * 0.16) h)"),
            'brand' => $brand,
            'page' => $light('background'),
            'pastels' => [$light('peach-strong'), $light('pink-strong'), $light('mint-strong')],
            'dark_stage' => $dark('stage', "oklch(from $darkBrand 0.27 min(calc(c * 0.5), 0.1) h)"),
            'dark_page' => $dark('background'),
            'dark_brand' => $dark('primary', "oklch(from $darkBrand clamp(0.72, calc(l + 0.24), 0.86) min(c, 0.16) h)"),
            'font' => SkinCss::stack($m, $m->fonts['titles'] ?? 'Unbounded') ?? 'sans-serif',
            'upper' => $m->titles['uppercase'] ?? false,
            'corner' => $m->corners['buttons'] ?? '9999px',
        ];
    }

    /**
     * A colour written out, following names of other colours ("muted").
     *
     * @param  array<string, string>  $colours
     */
    private static function colour(array $colours, string $token): ?string
    {
        // Two names can point at each other: a few steps are plenty.
        for ($i = 0; $i < 5 && isset($colours[$token]); $i++) {
            if (! in_array($colours[$token], SkinTokens::COLOURS, true)) {
                return $colours[$token];
            }
            $token = $colours[$token];
        }

        return null;
    }
}
