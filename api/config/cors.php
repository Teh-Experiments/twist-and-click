<?php

/*
| The web app and the API live at one address, so no other website needs
| to read the API's answers from a visitor's browser. With no path listed
| here, the API never says "Access-Control-Allow-Origin" (Laravel's own
| default says it to everyone for api/*).
*/
return [
    'paths' => [],
    'allowed_origins' => [],
];
