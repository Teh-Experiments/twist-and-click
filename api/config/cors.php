<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Other websites
    |--------------------------------------------------------------------------
    |
    | The web app and the API live at one address, so no other website needs
    | to read the API's answers from a visitor's browser. With no path listed
    | here, the API never says "Access-Control-Allow-Origin" (Laravel's own
    | default says it to everyone for api/*).
    |
    */

    'paths' => [],

    'allowed_methods' => ['*'],

    'allowed_origins' => [],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
