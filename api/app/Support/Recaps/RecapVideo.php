<?php

namespace App\Support\Recaps;

/**
 * Reads just enough of an uploaded file to know it is a video every browser
 * can play: an MP4 or MOV (they are built the same way, in "boxes") with
 * H.264 video. What the browser said about the file is not trusted.
 */
class RecapVideo
{
    /** The index of a video of a few minutes is far smaller. */
    private const MAX_INDEX = 20_000_000;

    /**
     * Its length in seconds (null when the file does not say), or false when it is not such a video.
     */
    public static function duration(string $path): int|false|null
    {
        $index = self::index($path);
        if ($index === null || ! str_contains($index, 'avc1') || preg_match('/hvc1|hev1|av01|vp09/', $index)) {
            return false;
        }
        $at = strpos($index, 'mvhd');
        // "mvhd": version, flags, two dates, then units per second and length in those units (longer numbers in version 1).
        $long = $at !== false && ($index[$at + 4] ?? "\0") === "\1";
        $data = $at === false ? '' : substr($index, $at + ($long ? 24 : 16), $long ? 12 : 8);
        if (strlen($data) < ($long ? 12 : 8)) {
            return null;
        }
        $time = unpack($long ? 'Nunits/Jlength' : 'Nunits/Nlength', $data);

        return $time && $time['units'] > 0 && $time['length'] > 0 ? (int) round($time['length'] / $time['units']) : null;
    }

    /** The "moov" box, which describes the tracks; null when the file is not made of boxes from "ftyp" on. */
    private static function index(string $path): ?string
    {
        $file = @fopen($path, 'rb');
        if ($file === false) {
            return null;
        }
        try {
            $end = (int) (fstat($file)['size'] ?? 0);
            for ($at = 0; $at + 8 <= $end; $at += $size) {
                fseek($file, $at);
                $head = (string) fread($file, 16);
                $size = unpack('N', $head)[1] ?? 0;
                $type = substr($head, 4, 4);
                if ($size === 1 && strlen($head) === 16) {
                    $size = unpack('J', substr($head, 8))[1] ?? 0;
                } elseif ($size === 0) {
                    $size = $end - $at;
                }
                if ($size < 8 || $at + $size > $end || ($at === 0 && $type !== 'ftyp')) {
                    return null;
                }
                if ($type === 'moov') {
                    fseek($file, $at);

                    return $size > self::MAX_INDEX ? null : (string) stream_get_contents($file, $size);
                }
            }

            return null;
        } finally {
            fclose($file);
        }
    }
}
