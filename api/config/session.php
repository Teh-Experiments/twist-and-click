<?php

use Illuminate\Support\Str;

return [
    'driver' => env('SESSION_DRIVER', 'database'),

    // Minutes without using the app before it asks for the login again.
    'lifetime' => (int) env('SESSION_LIFETIME', 480),

    'cookie' => env('SESSION_COOKIE', Str::slug((string) env('APP_NAME', 'laravel')).'-session'),

    // Whether the cookie only goes over HTTPS: App\Http\Middleware\SecureCookies decides, unless this says so.
    'secure' => env('SESSION_SECURE_COOKIE'),
    // Scripts can't read it, and other websites' forms don't send it.
    'http_only' => env('SESSION_HTTP_ONLY', true),
    'same_site' => env('SESSION_SAME_SITE', 'lax'),

    // Text only, never PHP objects, which someone with the app's key could use to run code.
    'serialization' => 'json',
];
