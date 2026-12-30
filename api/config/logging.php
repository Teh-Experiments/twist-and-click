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

        'monthly' => ['driver' => 'monthly', 'max_files' => 3] + $file,

        // One file that never starts again: for development.
        'single' => ['driver' => 'single'] + $file,

        // The hosting's own log, for whoever sets LOG_CHANNEL to one of them.
        'syslog' => ['driver' => 'syslog', 'level' => env('LOG_LEVEL', 'warning'), 'replace_placeholders' => true],
        'errorlog' => ['driver' => 'errorlog', 'level' => env('LOG_LEVEL', 'warning'), 'replace_placeholders' => true],
    ],
];
