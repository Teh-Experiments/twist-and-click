<?php

use App\Support\Security\SafeLogLines;

// SafeLogLines: what a visitor sends can't add lines of its own to the log.
$file = [
    'tap' => [SafeLogLines::class],
    'path' => storage_path('logs/laravel.log'),
    'level' => env('LOG_LEVEL', 'warning'),
    'replace_placeholders' => true,
];

return [
    'default' => env('LOG_CHANNEL', 'daily'),

    'channels' => [
        'daily' => ['driver' => 'daily', 'max_files' => env('LOG_DAILY_DAYS', 14)] + $file,

        // One file that never starts again: for development.
        'single' => ['driver' => 'single'] + $file,
    ],
];
