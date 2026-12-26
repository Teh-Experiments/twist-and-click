<?php

return [
    'db_connection_failed' => 'Connexion à la base de données impossible : :error',
    'db_login' => 'Le nom d\'utilisateur ou le mot de passe de la base de données est incorrect.',
    'db_no_access' => 'L\'utilisateur existe, mais n\'a pas de droits sur la base de données « :database ». Accordez-les dans le panneau de votre hébergeur.',
    'db_unknown' => 'Il n\'existe aucune base de données « :database ». Créez-la dans le panneau de votre hébergeur ou vérifiez le nom.',
    'db_has_school' => 'La base de données « :database » contient déjà une école, « :school », et l\'installation effacerait ses réglages. Choisissez une base de données vide. Pour retrouver cette école, voyez « La page d\'installation réapparaît » dans le guide d\'installation.',
    'db_server' => 'Le serveur de la base de données est injoignable (:host, port :port). Vérifiez les deux : votre hébergeur vous les indique.',
    'requirements_unmet' => 'Le serveur ne remplit pas toutes les conditions.',
    'not_installed' => 'L\'application n\'est pas encore installée.',
    'already_installed' => 'L\'application est déjà installée.',
    'wrong_code' => 'Le code d\'installation n\'est pas correct. Copiez-le à nouveau depuis le fichier install-code du dossier api/storage/app.',
];
