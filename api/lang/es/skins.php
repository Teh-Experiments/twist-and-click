<?php

return [
    'not_json' => 'No se puede leer su skin.json: puede faltar o sobrar una coma, unas comillas o una llave.',
    'no_manifest' => 'No contiene ningún skin.json.',
    'newer' => 'Está hecho para una versión más nueva de la aplicación. Actualízala primero.',
    'reserved' => 'El id ":id" es el del estilo propio de la aplicación. Ponle otro id.',
    'folder_name' => 'La carpeta debe llamarse ":id", como el id de su skin.json.',
    'wrong_value' => 'El valor de ":at" en su skin.json falta o no está permitido.',
    'unknown_colour' => 'Su skin.json cambia un color que la aplicación no tiene: ":name" (en ":at").',
    'unknown_font' => 'La letra ":font" (en ":at") no está en su lista de letras.',
    'bad_font' => 'El archivo de letra ":file" falta, no es WOFF2 o pesa más de 1 MB.',
    'not_zip' => 'Este archivo no es un ZIP, o está dañado.',
    'too_big' => 'El ZIP pesa demasiado: como mucho :mb MB.',
    'not_writable' => 'No se pudo guardar el estilo: comprueba que la aplicación puede escribir en api/storage/app/skins y que el disco no está lleno.',
    'no_zip_support' => 'Este hosting no puede abrir archivos ZIP (la extensión "zip" de PHP está desactivada). Copia la carpeta del estilo en api/storage/app/skins.',
    'not_installed' => 'Ese estilo no está instalado.',
];
