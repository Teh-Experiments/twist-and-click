<?php

/*
 * Twist and Click's page. Serves index.html (the Angular app) with its
 * <base href> set to the folder the app is installed in, so the same files
 * work at the root of a site (classes.myschool.com) and in a subfolder
 * (myschool.com/classes/), also after an update replaced index.html.
 * The .htaccess sends every page address here.
 */

$folder = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/').'/';
$html = (string) file_get_contents(__DIR__.'/index.html');

header('Content-Type: text/html; charset=utf-8');
// Never cached, so a new version is picked up at once.
header('Cache-Control: no-cache, no-store, must-revalidate');

echo preg_replace('#<base href="/"\s*/?>#', '<base href="'.htmlspecialchars($folder, ENT_QUOTES).'">', $html, 1);
