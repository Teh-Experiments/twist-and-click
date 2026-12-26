<?php

return [
    'not_json' => 'Its skin.json cannot be read: a comma, quote or bracket may be missing or left over.',
    'no_manifest' => 'There is no skin.json in it.',
    'newer' => 'It is made for a newer version of the app. Update the app first.',
    'reserved' => 'The id ":id" is the app\'s own look. Give the skin another id.',
    'folder_name' => 'The folder must be called ":id", like the id in its skin.json.',
    'wrong_value' => 'The value of ":at" in its skin.json is missing or not allowed.',
    'unknown_colour' => 'Its skin.json sets a colour the app does not have: ":name" (in ":at").',
    'unknown_font' => 'The font ":font" (in ":at") is not in its list of fonts.',
    'bad_font' => 'The font file ":file" is missing, is not a WOFF2 font or is over 1 MB.',
    'not_zip' => 'This file is not a ZIP, or it is damaged.',
    'too_big' => 'The ZIP is too big: :mb MB at most.',
    'not_writable' => 'The skin could not be saved: check that the app can write in api/storage/app/skins and that the disk is not full.',
    'no_zip_support' => 'This hosting cannot open ZIP files (PHP\'s "zip" extension is off). Copy the skin\'s folder to api/storage/app/skins instead.',
    'not_installed' => 'That skin is not installed.',
];
