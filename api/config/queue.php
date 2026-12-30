<?php

return [
    /*
    | Work is done at once, in the request or the scheduled task that asks for
    | it: ordinary hosting has nothing running all the time to do it later.
    */
    'default' => env('QUEUE_CONNECTION', 'sync'),
];
