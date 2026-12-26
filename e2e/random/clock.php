<?php

// Loaded before every PHP script of the random run (school.mjs): the app takes
// its time from the file the run writes, so a seed always meets the same days
// and hours, and a run goes through weeks of school life in a few minutes.

$clock = getenv('RANDOM_CLOCK');
if (is_string($clock) && is_file($clock)) {
    require_once __DIR__.'/../../api/vendor/autoload.php';
    Carbon\CarbonImmutable::setTestNow(new Carbon\CarbonImmutable(trim((string) file_get_contents($clock)), 'UTC'));
}
