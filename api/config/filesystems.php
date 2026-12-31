<?php

return [
    'disks' => [
        'local' => [
            'driver' => 'local',
            'root' => storage_path('app/private'),
            // The app sends its own files. Without this, Laravel adds an address that sends any of this folder's.
            'serve' => false,
            'throw' => false,
            'report' => false,
        ],
    ],
];
