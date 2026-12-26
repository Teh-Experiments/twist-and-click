<?php

return [
    'not_json' => 'Son skin.json est illisible : il manque peut-être une virgule, un guillemet ou une accolade, ou il y en a un de trop.',
    'no_manifest' => 'Il ne contient pas de skin.json.',
    'newer' => 'Il est fait pour une version plus récente de l\'application. Mettez d\'abord l\'application à jour.',
    'reserved' => 'L\'id « :id » est celui de l\'apparence propre à l\'application. Donnez un autre id à l\'habillage.',
    'folder_name' => 'Le dossier doit s\'appeler « :id », comme l\'id dans son skin.json.',
    'wrong_value' => 'La valeur de « :at » dans son skin.json manque ou n\'est pas autorisée.',
    'unknown_colour' => 'Son skin.json définit une couleur que l\'application n\'a pas : « :name » (dans « :at »).',
    'unknown_font' => 'La police « :font » (dans « :at ») n\'est pas dans sa liste de polices.',
    'bad_font' => 'Le fichier de police « :file » manque, n\'est pas une police WOFF2 ou dépasse 1 Mo.',
    'not_zip' => 'Ce fichier n\'est pas un ZIP, ou il est endommagé.',
    'too_big' => 'Le ZIP est trop lourd : :mb Mo au maximum.',
    'not_writable' => 'L\'habillage n\'a pas pu être enregistré : vérifiez que l\'application peut écrire dans api/storage/app/skins et que le disque n\'est pas plein.',
    'no_zip_support' => 'Cet hébergement ne peut pas ouvrir les fichiers ZIP (l\'extension « zip » de PHP est désactivée). Copiez plutôt le dossier de l\'habillage dans api/storage/app/skins.',
    'not_installed' => 'Cet habillage n\'est pas installé.',
];
