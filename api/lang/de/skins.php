<?php

return [
    'not_json' => 'Die skin.json kann nicht gelesen werden: Vielleicht fehlt ein Komma, ein Anführungszeichen oder eine Klammer, oder es ist eines zu viel.',
    'no_manifest' => 'Es ist keine skin.json enthalten.',
    'newer' => 'Es ist für eine neuere Version der App gemacht. Aktualisiere zuerst die App.',
    'reserved' => 'Die id „:id“ gehört zum eigenen Aussehen der App. Gib dem Design eine andere id.',
    'folder_name' => 'Der Ordner muss „:id“ heißen, wie die id in der skin.json.',
    'wrong_value' => 'Der Wert von „:at“ in der skin.json fehlt oder ist nicht erlaubt.',
    'unknown_colour' => 'Die skin.json legt eine Farbe fest, die die App nicht hat: „:name“ (in „:at“).',
    'unknown_font' => 'Die Schrift „:font“ (in „:at“) steht nicht in der Liste der Schriften.',
    'bad_font' => 'Die Schriftdatei „:file“ fehlt, ist keine WOFF2-Schrift oder ist größer als 1 MB.',
    'not_zip' => 'Diese Datei ist kein ZIP oder sie ist beschädigt.',
    'too_big' => 'Das ZIP ist zu groß: höchstens :mb MB.',
    'not_writable' => 'Das Design konnte nicht gespeichert werden: Prüfe, ob die App in api/storage/app/skins schreiben kann und ob die Festplatte voll ist.',
    'no_zip_support' => 'Dieses Hosting kann keine ZIP-Dateien öffnen (die PHP-Erweiterung „zip“ ist ausgeschaltet). Kopiere stattdessen den Ordner des Designs nach api/storage/app/skins.',
    'not_installed' => 'Dieses Design ist nicht installiert.',
];
