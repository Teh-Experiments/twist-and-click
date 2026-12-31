<?php

use App\Models\User;

return [
    'providers' => [
        'users' => ['driver' => 'eloquent', 'model' => User::class],
    ],

    'passwords' => [
        // Invitation links for new students: same flow as a password reset,
        // but valid for a week and kept in their own table.
        'invites' => [
            'provider' => 'users',
            'table' => 'invitation_tokens',
            'expire' => 60 * 24 * 7,
            'throttle' => 30,
        ],
    ],
];
