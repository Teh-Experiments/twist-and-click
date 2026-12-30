<?php

return [
    /*
    | Version of this release, written to api/VERSION by the release build.
    */
    'version' => is_file(base_path('VERSION')) ? trim((string) file_get_contents(base_path('VERSION'))) : 'dev',

    /*
    | The migrations of this release, one name per line, written to
    | api/MIGRATIONS by the release build. Files in the folder that are not in
    | it are of another version. Empty in development: every file counts.
    */
    'migrations' => is_file(base_path('MIGRATIONS')) ? file(base_path('MIGRATIONS'), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : null,

    /*
    | Public JSON file that says which version is the latest ({"version",
    | "notes", "php", "sha256"}), checked once a day (see App\Support\System\UpdateCheck).
    | The release build writes it to api/UPDATE_URL; empty: no check.
    */
    'update_url' => env('DANCE_UPDATE_URL') ?: (is_file(base_path('UPDATE_URL')) ? trim((string) file_get_contents(base_path('UPDATE_URL'))) : null),

    /*
    | Where schools download new versions (api/DOWNLOAD_URL in the zip). The
    | "new version" notice links there, never to an address from the feed.
    */
    'download_url' => env('DANCE_DOWNLOAD_URL') ?: (is_file(base_path('DOWNLOAD_URL')) ? trim((string) file_get_contents(base_path('DOWNLOAD_URL'))) : null),

    /*
    | Where this version's source code is published (api/SOURCE_URL in the
    | zip): the "Source code" link on the login page and in Settings > System.
    | A school that publishes a changed version can link to that instead. Empty: no link.
    */
    'source_url' => env('DANCE_SOURCE_URL') ?: (is_file(base_path('SOURCE_URL')) ? trim((string) file_get_contents(base_path('SOURCE_URL'))) : null),

    /*
    | Public minisign keys of the releases (api/UPDATE_KEY in the zip): the one
    | in use and, if there is one, a spare for the day it is lost. With them
    | the notice only appears when latest.json carries a valid signature
    | (latest.json.minisig next to it), made with a key that never leaves the
    | maintainer's computer.
    */
    'update_key' => env('DANCE_UPDATE_KEY') ?: (is_file(base_path('UPDATE_KEY')) ? trim((string) file_get_contents(base_path('UPDATE_KEY'))) : null),

    /*
    | File written by the install wizard once the school is set up. While it is
    | missing, the API only answers the install endpoints.
    */
    'installed_marker' => storage_path('app/installed.json'),

    /*
    | Folder of the setup code the install wizard asks for, written there
    | before installation and removed after it (see App\Support\System\InstallCode).
    */
    'install_code_dir' => storage_path('app'),

    /*
    | New passwords are checked against the list of passwords published from
    | data leaks (haveibeenpwned.com, k-anonymity: the password never leaves).
    | Set DANCE_LEAKED_PASSWORD_CHECK=false to skip it.
    */
    'leaked_password_check' => (bool) env('DANCE_LEAKED_PASSWORD_CHECK', true),

    /*
    | Lets local development and the test suite skip the install wizard.
    */
    'assume_installed' => (bool) env('DANCE_ASSUME_INSTALLED', false),

    /*
    | Public demo: "Try as" buttons on the login page, no email sent, the
    | settings that could do harm closed, and a copy of the example school for
    | each visitor (see App\Support\Demo\DemoCopies). Never on a school's real
    | install: nobody could log in to it.
    */
    'demo_mode' => (bool) env('DANCE_DEMO_MODE', false),
    // Where the example school and the visitors' copies are kept, and how many copies there can be at once.
    'demo_path' => env('DANCE_DEMO_PATH') ?: storage_path('app/private/demo'),
    'demo_max_copies' => (int) env('DANCE_DEMO_MAX_COPIES', 300),
    'demo_look_file' => storage_path('app/demo-look.json'),
    // The example school the public demo, the local seeder and demo:reset build:
    // swingeando (the app's own), bosque or cabaret.
    'demo_school' => env('DANCE_DEMO_SCHOOL', 'swingeando'),

    /*
    | Folder for the copies of the database (Settings > System). Empty: inside
    | api/storage, which cannot be downloaded from the web.
    */
    'backup_path' => env('DANCE_BACKUP_PATH') ?: storage_path('app/private/backups'),

    /*
    | What the app does for itself once a day (App\Support\System\DailyUpkeep):
    | a copy of the database, among other things. Only the tests turn it off,
    | or each of them would save a copy.
    */
    'daily_upkeep' => true,

    /*
    | Folder for the class recap videos. Empty: inside api/storage, which
    | cannot be downloaded from the web: the app checks who may watch each one.
    */
    'recap_path' => env('DANCE_RECAP_PATH') ?: storage_path('app/private/recaps'),

    /*
    | Folder of the school's own skins, one folder each with its skin.json and
    | fonts (docs/en/skins.md). Those that come with the app are in resources/skins.
    */
    'skins_path' => env('DANCE_SKINS_PATH') ?: storage_path('app/skins'),

    /*
    | Minimum PHP version checked by the install wizard.
    */
    'min_php' => '8.3.0',

    /*
    | Last day each PHP version gets security fixes (php.net/supported-versions).
    | Settings > System > Health warns six months before. Add new versions here.
    */
    'php_support_ends' => [
        '8.3' => '2027-12-31',
        '8.4' => '2028-12-31',
        '8.5' => '2029-12-31',
    ],

    /*
    | PHP extensions checked by the install wizard.
    */
    'required_extensions' => [
        'ctype', 'curl', 'dom', 'fileinfo', 'filter', 'mbstring', 'openssl', 'pdo', 'pdo_mysql', 'session', 'tokenizer', 'xml', 'zlib',
    ],

    /*
    | PHP extensions the app can do without. Each is a check of Settings >
    | System > Health, whose text says what is missing without it.
    */
    'optional_extensions' => ['zip', 'sodium'],

    /*
    | Addresses of a proxy or CDN in front of the app whose X-Forwarded-For
    | header can be believed (comma separated, or *). Empty: none.
    */
    'trusted_proxies' => env('DANCE_TRUSTED_PROXIES'),
];
