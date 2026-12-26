<?php

namespace App\Http\Controllers;

use App\Support\Skins\SkinLibrary;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** A font file of an installed skin. Public, since the login page wears the school's skin. */
class SkinFontController extends Controller
{
    public function __invoke(string $id, string $file, SkinLibrary $skins): BinaryFileResponse
    {
        $path = $skins->find($id)?->fontPath($file) ?? abort(404);

        return response()->file($path, [
            'Content-Type' => 'font/woff2',
            // The address carries a fingerprint of the file, so it can be cached for good.
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }
}
