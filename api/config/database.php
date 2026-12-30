<?php

use Pdo\Mysql;

// Schools use MySQL or MariaDB; only the name of the driver changes.
$school = [
    'url' => env('DB_URL'),
    'host' => env('DB_HOST', '127.0.0.1'),
    'port' => env('DB_PORT', '3306'),
    'database' => env('DB_DATABASE', 'laravel'),
    'username' => env('DB_USERNAME', 'root'),
    'password' => env('DB_PASSWORD', ''),
    'unix_socket' => env('DB_SOCKET', ''),
    'charset' => env('DB_CHARSET', 'utf8mb4'),
    'collation' => env('DB_COLLATION', 'utf8mb4_unicode_ci'),
    'prefix' => '',
    'prefix_indexes' => true,
    'strict' => true,
    // Each query sees what others have saved by then. With the server's default, a
    // request that waited its turn for a lock would go on with what it read before.
    'isolation_level' => 'READ COMMITTED',
    // The app writes its times in UTC. A database left on the hosting's local time would read
    // them as local: an hour that the clock change skips is refused, and the others move.
    'timezone' => '+00:00',
    'engine' => null,
    'options' => extension_loaded('pdo_mysql') ? array_filter([
        Mysql::ATTR_SSL_CA => env('MYSQL_ATTR_SSL_CA'),
    ]) : [],
];

return [
    'default' => env('DB_CONNECTION', 'sqlite'),

    'connections' => [
        'mysql' => ['driver' => 'mysql'] + $school,
        // Schools use "mysql" for MariaDB too. Laravel adds this one by itself, without what is above.
        'mariadb' => ['driver' => 'mariadb'] + $school,

        // For development, the tests and the visitors' copies of the public demo.
        'sqlite' => [
            'driver' => 'sqlite',
            'url' => env('DB_URL'),
            'database' => env('DB_DATABASE', database_path('database.sqlite')),
            'prefix' => '',
            'foreign_key_constraints' => env('DB_FOREIGN_KEYS', true),
            // Two people writing at once: the second waits instead of failing.
            'busy_timeout' => 5000,
            'journal_mode' => null,
            // OFF doesn't wait for the disk: only for a database that can be lost, like the browser tests'.
            'synchronous' => env('DB_SYNCHRONOUS'),
            // A transaction takes its turn before it reads, so two cannot both see the last free place.
            'transaction_mode' => 'IMMEDIATE',
        ],
    ],
];
