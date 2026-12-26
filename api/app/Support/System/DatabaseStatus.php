<?php

namespace App\Support\System;

use Illuminate\Database\Migrations\Migrator;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use PDO;
use RuntimeException;
use Throwable;

/**
 * Compares the database with the uploaded code: after a school uploads a new
 * version, its new migrations are pending until a manager applies them from
 * the app (no command line needed).
 */
class DatabaseStatus
{
    /** @var list<string>|null */
    private ?array $pending = null;

    public function __construct(private readonly Migrator $migrator) {}

    /** The database server's version, such as "10.6.18-MariaDB"; null when it doesn't say. */
    public function version(): ?string
    {
        try {
            return DB::connection()->getPdo()->getAttribute(PDO::ATTR_SERVER_VERSION);
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * @return list<string> names of the migrations not yet applied
     */
    public function pendingMigrations(): array
    {
        if ($this->pending !== null) {
            return $this->pending;
        }

        $files = $this->ownMigrations();
        // Asked on nearly every request: once the database is up to date, it
        // stays so until another version is uploaded with new files.
        $key = 'database-status:'.md5(implode(',', $files));
        if (rescue(fn () => Cache::get($key), report: false) === true) {
            return $this->pending = [];
        }
        $repository = $this->migrator->getRepository();
        $ran = $repository->repositoryExists() ? $repository->getRan() : [];
        $this->pending = array_values(array_diff($files, $ran));
        if ($this->pending === []) {
            rescue(fn () => Cache::put($key, true, now()->addDay()), report: false);
        }

        return $this->pending;
    }

    /**
     * The migrations of this version. After going back to an earlier one,
     * the files of the later version are still in the folder: they are not
     * this version's, and the app must not ask to apply them.
     *
     * @return list<string>
     */
    private function ownMigrations(): array
    {
        $files = array_keys($this->migrator->getMigrationFiles([database_path('migrations')]));
        $own = config('dance.migrations');

        return $own === null ? $files : array_values(array_intersect($files, $own));
    }

    public function updateRequired(): bool
    {
        return $this->pendingMigrations() !== [];
    }

    /**
     * Applies the pending migrations.
     *
     * @return list<string> the migrations applied
     */
    public function update(): array
    {
        // A big table can take a while to change, and a migration cut half way is hard to mend.
        LongWork::allow();
        $pending = $this->pendingMigrations();

        $paths = array_map(fn (string $name) => database_path("migrations/$name.php"), $pending);
        if ($pending !== [] && Artisan::call('migrate', ['--force' => true, '--path' => $paths, '--realpath' => true]) !== 0) {
            throw new RuntimeException(trim(Artisan::output()));
        }
        // Compiled email templates from the old version are rebuilt on demand.
        Artisan::call('view:clear');

        $this->pending = null;

        return $pending;
    }
}
