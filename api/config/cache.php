<?php

use Illuminate\Support\Str;

return [
    // Files work on any hosting, and before there is a database.
    'default' => env('CACHE_STORE', 'file'),

    'stores' => [
        'file' => [
            'driver' => 'file',
            'path' => storage_path('framework/cache/data'),
            // Apart, so emptying the cache during an update doesn't let go of what is held.
            'lock_path' => storage_path('framework/cache/locks'),
        ],

        // For the tests.
        'array' => [
            'driver' => 'array',
            // The tests turn it on, so that what a real store can't give back fails there too.
            'serialize' => (bool) env('CACHE_ARRAY_SERIALIZE', false),
        ],
    ],

    'prefix' => env('CACHE_PREFIX', Str::slug((string) env('APP_NAME', 'laravel')).'-cache-'),

    // The cache gives back text, numbers and lists, never objects: a file someone
    // managed to change can't make the app run code.
    'serializable_classes' => false,
];
