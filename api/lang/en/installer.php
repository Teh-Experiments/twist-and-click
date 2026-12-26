<?php

return [
    'db_connection_failed' => 'Could not connect to the database: :error',
    'db_login' => 'The database username or password is wrong.',
    'db_no_access' => 'The user exists but has no permission on the database ":database". Grant it in your hosting panel.',
    'db_unknown' => 'There is no database called ":database". Create it in your hosting panel or check the name.',
    'db_has_school' => 'The database ":database" already holds a school, ":school", and installing here would erase its settings. Choose an empty database. To go back to that school, see "The install page shows up again" in the install guide.',
    'db_server' => 'The database server cannot be reached (:host, port :port). Check both: your hosting tells you what they are.',
    'requirements_unmet' => 'The server does not meet all the requirements.',
    'not_installed' => 'The application has not been installed yet.',
    'already_installed' => 'The application is already installed.',
    'wrong_code' => 'The setup code is not right. Copy it again from the install-code file in the folder api/storage/app.',
];
