<?php

// Only what the app chose. Laravel fills in the rest of each file of this folder with its
// own defaults, which are in vendor/laravel/framework/config.
return [
    'name' => env('APP_NAME', 'Laravel'),

    // Times are kept in UTC. The school's own time zone is a setting (App\Support\Schedule\SchoolClock).
    'timezone' => 'UTC',

    // Before there is a school or a login; then each uses their language.
    'locale' => env('APP_LOCALE', 'en'),
    'fallback_locale' => env('APP_FALLBACK_LOCALE', 'en'),
];
