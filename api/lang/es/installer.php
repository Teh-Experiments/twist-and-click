<?php

return [
    'db_connection_failed' => 'No se ha podido conectar con la base de datos: :error',
    'db_login' => 'El usuario o la contraseña de la base de datos no son correctos.',
    'db_no_access' => 'El usuario existe, pero no tiene permiso sobre la base de datos «:database». Dáselo en el panel de tu hosting.',
    'db_unknown' => 'No existe ninguna base de datos llamada «:database». Créala en el panel de tu hosting o revisa el nombre.',
    'db_has_school' => 'La base de datos «:database» ya tiene una escuela, «:school», y al instalar aquí se borrarían sus ajustes. Elige una base de datos vacía. Para volver a esa escuela, mira «La página de instalación aparece otra vez» en la guía de instalación.',
    'db_server' => 'No se llega al servidor de la base de datos (:host, puerto :port). Revisa los dos: tu hosting te dice cuáles son.',
    'requirements_unmet' => 'El servidor no cumple todos los requisitos.',
    'not_installed' => 'La aplicación todavía no está instalada.',
    'already_installed' => 'La aplicación ya está instalada.',
    'wrong_code' => 'El código de instalación no es correcto. Cópialo otra vez del archivo install-code de la carpeta api/storage/app.',
];
