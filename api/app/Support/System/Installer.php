<?php

namespace App\Support\System;

use App\Enums\Role;
use App\Models\DanceClass;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoSchool;
use App\Support\Demo\Schools\DemoSchools;
use App\Support\Security\PrivateFiles;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use PDO;
use PDOException;
use RuntimeException;

/**
 * Performs the first-run installation: checks the server, writes the .env
 * file, creates the tables and the first manager.
 */
class Installer
{
    public function __construct(
        private readonly string $envPath,
        private readonly PrivateFiles $privateFiles = new PrivateFiles,
    ) {}

    /**
     * With $appUrl, also asks that address for api/.env and api/composer.json,
     * as a stranger would: a hosting that serves them ignores api/.htaccess
     * and would hand out the database password once installed.
     *
     * @return list<array{key: string, ok: bool, detail?: string, unknown?: bool}>
     */
    public function requirements(?string $appUrl = null): array
    {
        $checks = [[
            'key' => 'php',
            'ok' => version_compare(PHP_VERSION, config('dance.min_php'), '>='),
            'detail' => PHP_VERSION.' (>= '.config('dance.min_php').')',
        ]];

        foreach (config('dance.required_extensions') as $ext) {
            $checks[] = ['key' => 'ext', 'ok' => extension_loaded($ext), 'detail' => $ext];
        }

        $checks[] = ['key' => 'storage', 'ok' => is_writable(storage_path()) && is_writable(storage_path('app'))];
        $checks[] = ['key' => 'cache', 'ok' => is_writable(base_path('bootstrap/cache'))];
        $checks[] = [
            'key' => 'env',
            'ok' => is_file($this->envPath) ? is_writable($this->envPath) : is_writable(dirname($this->envPath)),
        ];
        if ($appUrl !== null) {
            // "unknown" (the hosting cannot call its own address) does not block, but the wizard says so.
            $private = $this->privateFiles->check($appUrl);
            $checks[] = ['key' => 'private', 'ok' => $private !== PrivateFiles::FAIL, 'unknown' => $private === PrivateFiles::UNKNOWN];
        }

        return $checks;
    }

    /**
     * Fails, saying what is wrong in plain words, when the database cannot be used.
     *
     * @param  array{driver: string, host?: string, port?: int|string, database: string, username?: string, password?: string}  $db
     */
    public function checkDatabase(array $db): void
    {
        $connection = $this->connectionConfig($db);
        $this->assertCanConnect($connection);
        $this->assertNoSchool($connection);
    }

    /**
     * @param  array{driver: string, host?: string, port?: int|string, database: string, username?: string, password?: string}  $db
     * @param  array{school_name: string, timezone: string, locale: string, manager_name: string, manager_email: string, manager_password: string, demo_data?: bool, demo_school?: string|null}  $school
     */
    public function install(array $db, array $school, string $appUrl): User
    {
        // Every table is made here, and then the example school: a table cut half way is hard to mend.
        LongWork::allow();
        $connection = $this->connectionConfig($db);
        $this->assertCanConnect($connection);
        $this->assertNoSchool($connection);

        // Use the new connection for the rest of this request.
        config(['database.default' => 'install']);

        $exitCode = Artisan::call('migrate', ['--force' => true, '--database' => 'install']);
        if ($exitCode !== 0) {
            throw new RuntimeException('Migration failed: '.Artisan::output());
        }

        Installation::markStarted($this->databaseId($connection));
        $user = DB::connection('install')->transaction(function () use ($school) {
            Setting::query()->delete();
            Setting::query()->create([
                'school_name' => $school['school_name'],
                'timezone' => $school['timezone'],
                'locale' => $school['locale'],
            ]);

            // updateOrCreate lets a failed attempt be retried with the same email.
            $manager = User::query()->updateOrCreate(['email' => $school['manager_email']], [
                'name' => $school['manager_name'],
                'password' => $school['manager_password'],
                'role' => Role::Manager,
                'active' => true,
                'locale' => $school['locale'],
            ]);
            // They chose their password here, as others do from an invitation (User::neverInvited).
            $manager->forceFill(['remember_token' => Str::random(60)])->save();

            return $manager;
        });

        // A retried install keeps the demo school of the failed attempt.
        if (! empty($school['demo_data']) && DanceClass::query()->doesntExist()) {
            // The example school's data and look; the school keeps the name it typed.
            $example = DemoSchools::get($school['demo_school'] ?? null);
            app(DemoSchool::class)->build(school: $example);
            Setting::current()->update(['skin' => $example->skin()]);
        }

        $this->writeEnv($db, $school, $appUrl);
        Installation::markInstalled();

        return $user;
    }

    /**
     * @param  array<string, mixed>  $db
     * @return array<string, mixed>
     */
    private function connectionConfig(array $db): array
    {
        if ($db['driver'] === 'sqlite') {
            return [
                'driver' => 'sqlite',
                'database' => $db['database'],
                'prefix' => '',
                'foreign_key_constraints' => true,
            ];
        }

        return array_merge(config('database.connections.mysql'), [
            'host' => $db['host'] ?? 'localhost',
            'port' => (string) ($db['port'] ?? 3306),
            'database' => $db['database'],
            'username' => $db['username'] ?? '',
            'password' => $db['password'] ?? '',
            'url' => null,
        ]);
    }

    /** @param  array<string, mixed>  $connection */
    private function assertCanConnect(array $connection): void
    {
        try {
            if ($connection['driver'] === 'sqlite') {
                if (! is_file($connection['database'])) {
                    touch($connection['database']);
                }
                new PDO('sqlite:'.$connection['database']);

                return;
            }

            $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s', $connection['host'], $connection['port'], $connection['database']);
            new PDO($dsn, $connection['username'], $connection['password'], [PDO::ATTR_TIMEOUT => 5]);
        } catch (PDOException $e) {
            throw ValidationException::withMessages([
                'db' => $this->connectionError($e, $connection),
            ]);
        }
    }

    /**
     * Never installs over a school: the wizard can show up again when
     * api/storage was deleted, and its settings would be lost. What an
     * attempt of this same wizard left half done can be finished.
     *
     * @param  array<string, mixed>  $connection
     */
    private function assertNoSchool(array $connection): void
    {
        config(['database.connections.install' => $connection]);
        DB::purge('install');
        $schema = Schema::connection('install');
        if (Installation::startedOn($this->databaseId($connection)) || ! $schema->hasTable('settings') || ! $schema->hasTable('users')) {
            return;
        }
        $school = DB::connection('install')->table('settings')->value('school_name');
        if ($school !== null && DB::connection('install')->table('users')->exists()) {
            throw ValidationException::withMessages([
                'db' => __('installer.db_has_school', ['database' => basename((string) $connection['database']), 'school' => $school]),
            ]);
        }
    }

    /** @param  array<string, mixed>  $connection */
    private function databaseId(array $connection): string
    {
        return hash('sha256', implode('|', [$connection['driver'], $connection['host'] ?? '', $connection['port'] ?? '', $connection['database']]));
    }

    /**
     * What is wrong, in the words of whoever fills in the form.
     *
     * @param  array<string, mixed>  $connection
     */
    private function connectionError(PDOException $e, array $connection): string
    {
        return match ((int) ($e->errorInfo[1] ?? $e->getCode())) {
            1045, 1698 => __('installer.db_login'),
            1044 => __('installer.db_no_access', ['database' => $connection['database']]),
            1049 => __('installer.db_unknown', ['database' => $connection['database']]),
            2002, 2003, 2005 => __('installer.db_server', ['host' => $connection['host'], 'port' => $connection['port']]),
            default => __('installer.db_connection_failed', ['error' => $e->getMessage()]),
        };
    }

    /**
     * @param  array<string, mixed>  $db
     * @param  array<string, mixed>  $school
     */
    private function writeEnv(array $db, array $school, string $appUrl): void
    {
        $values = [
            'APP_NAME' => $school['school_name'],
            'APP_ENV' => 'production',
            'APP_KEY' => 'base64:'.base64_encode(random_bytes(32)),
            'APP_DEBUG' => 'false',
            'APP_URL' => rtrim($appUrl, '/'),
            'APP_LOCALE' => $school['locale'],
            'APP_FALLBACK_LOCALE' => 'en',
            'LOG_CHANNEL' => 'daily',
            'LOG_LEVEL' => 'warning',
            'DB_CONNECTION' => $db['driver'],
            'DB_HOST' => $db['host'] ?? '',
            'DB_PORT' => (string) ($db['port'] ?? ''),
            'DB_DATABASE' => $db['database'],
            'DB_USERNAME' => $db['username'] ?? '',
            'DB_PASSWORD' => $db['password'] ?? '',
            // Not files: a page's parallel requests can read a session file while another
            // rewrites it, find it empty and log the user out.
            'SESSION_DRIVER' => 'database',
            // In a subfolder, the login cookie stays inside it: other apps on the same site never get it.
            'SESSION_PATH' => rtrim((string) (parse_url($appUrl, PHP_URL_PATH) ?: ''), '/') ?: '/',
            'SESSION_LIFETIME' => '480',
            // Files in api/storage: the small checks made on every request cost no database queries.
            'CACHE_STORE' => 'file',
            'QUEUE_CONNECTION' => 'sync',
            'MAIL_MAILER' => 'smtp',
            'MAIL_HOST' => '',
            'MAIL_PORT' => '587',
            'MAIL_USERNAME' => '',
            'MAIL_PASSWORD' => '',
            'MAIL_FROM_ADDRESS' => $school['manager_email'],
            'MAIL_FROM_NAME' => $school['school_name'],
        ];

        $lines = ['# Written by the install wizard. Fill in the MAIL_ values to enable emails.'];
        foreach ($values as $key => $value) {
            $lines[] = $key.'='.self::quote($value);
        }

        if (file_put_contents($this->envPath, implode("\n", $lines)."\n") === false) {
            throw new RuntimeException('Could not write '.$this->envPath);
        }
        // The database password and the encryption key: for nobody else on the hosting.
        OwnFiles::close($this->envPath);
    }

    private static function quote(string $value): string
    {
        if ($value === '' || preg_match('/^[A-Za-z0-9_.:\/@+=-]+$/', $value)) {
            return $value;
        }

        return '"'.str_replace(['\\', '"', '$'], ['\\\\', '\\"', '\\$'], $value).'"';
    }
}
