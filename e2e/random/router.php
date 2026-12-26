<?php

// Laravel's router for PHP's own server, at the hour of the random run: that
// server does not load auto_prepend_file (school.mjs) before a router.

require __DIR__.'/clock.php';

return require __DIR__.'/../../api/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php';
