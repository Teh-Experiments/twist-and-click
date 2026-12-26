<?php

namespace App\Support\System;

/** Small images kept in the database as data URLs (the logo, event posters, recap stills). */
class DataImage
{
    /** Validation rule: PNG, JPEG or WebP. No SVG, which could carry scripts. */
    public const RULE = 'regex:#^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$#';

    /** The fingerprint that goes in the image's address, so browsers keep it until it changes. */
    public static function fingerprint(string $image): string
    {
        return substr(md5($image), 0, 10);
    }

    /**
     * The image type and bytes, or null when the stored text is not an image.
     *
     * @return array{type: string, bytes: string}|null
     */
    public static function decode(string $image): ?array
    {
        if (! preg_match('#^data:(image/(?:png|jpeg|webp));base64,(.+)$#s', $image, $m)) {
            return null;
        }
        $bytes = base64_decode($m[2], true);

        return $bytes === false ? null : ['type' => $m[1], 'bytes' => $bytes];
    }
}
