<?php

namespace App\Support\System;

use App\Enums\Role;
use App\Models\Setting;
use App\Models\User;
use App\Support\Attendance\AttendanceCache;
use App\Support\Enrolment\Enrolments;
use App\Support\Privacy\ErasePerson;
use App\Support\Recaps\RecapCleanup;
use App\Support\Schedule\Substitutes;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * Puts a copy's data back in the database (see DatabaseBackup, which writes them).
 *
 * @phpstan-type Account array{id: int, email: string, role: string, created_at: string|null, erased: bool, access: array<string, mixed>}
 */
class DatabaseRestore
{
    /** Columns that decide who can get in: a copy never brings older ones back. */
    private const ACCESS = [
        'password', 'active', 'remember_token', 'calendar_token', 'calendar_secret',
        'two_factor_secret', 'two_factor_recovery_codes', 'two_factor_confirmed_at',
    ];

    /**
     * The shape of a copy's file. A version that changes it writes a higher
     * number, and the ones before refuse it. The copy saved before an update is
     * written by the new version and is the way back to the old one: that copy
     * keeps the old shape (docs/development.md, "Migrations that change data").
     */
    public const FORMAT = 1;

    /** A batch is sent before it gets longer than this: a server refuses a very long one (posters are kept in the rows). */
    private const BATCH_BYTES = 1_000_000;

    public function __construct(
        private readonly DatabaseBackup $backup,
        private readonly SavedCopies $copies,
        private readonly RecapCleanup $recaps,
        private readonly MissedDataSteps $steps,
        private readonly ErasePerson $erase,
        private readonly Enrolments $enrolments,
        private readonly Substitutes $substitutes,
    ) {}

    /**
     * Replaces the data of every table with the copy's. Columns added since
     * the copy keep their defaults; tables the copy does not have are emptied.
     * What the updates since then did to the data is done again.
     * Returns how many rows were put back.
     */
    public function from(string $name): int
    {
        LongWork::allow();
        [$file, $meta] = $this->open($name);

        $tables = $this->backup->tables();
        $kept = $this->accessNow();
        Schema::disableForeignKeyConstraints();
        try {
            $count = DB::transaction(function () use ($file, $meta, $tables, $kept) {
                foreach (array_reverse($tables) as $table) {
                    DB::table($table)->delete();
                }
                // Not in the copy, where the same number may be somebody else: people turn notifications on again.
                DB::table('push_messages')->delete();
                DB::table('notices')->delete();
                DB::table('push_devices')->delete();
                $count = $this->putRows($file, $tables);
                $this->steps->run($meta['migrations'] ?? null);
                $this->keepAccess($kept);
                $this->eraseAgain($kept);

                return $count;
            });
        } finally {
            Schema::enableForeignKeyConstraints();
            gzclose($file);
            Setting::forget();
            AttendanceCache::changed();
        }
        // With the foreign keys back: what goes with an enrolment goes too.
        $this->leaveAgain();
        // The videos added since the copy: whoever undoes this finds them again.
        $this->recaps->spareLeftBehind();

        return $count;
    }

    /**
     * The rows left to read in the copy, some at a time, in the tables there are now.
     *
     * @param  resource  $file
     * @param  list<string>  $tables
     * @return int how many
     */
    private function putRows($file, array $tables): int
    {
        $columns = [];
        foreach ($tables as $table) {
            $columns[$table] = array_flip(Schema::getColumnListing($table));
        }
        [$count, $batch, $rows, $bytes] = [0, [], 0, 0];
        while (($line = gzgets($file)) !== false) {
            $row = json_decode($line, true);
            $table = $row['t'] ?? null;
            if (! isset($columns[$table])) {
                continue;
            }
            if ($rows >= 200 || $bytes + strlen($line) > self::BATCH_BYTES) {
                $this->insert($batch);
                [$batch, $rows, $bytes] = [[], 0, 0];
            }
            $batch[$table][] = array_intersect_key($row['r'], $columns[$table]);
            $rows++;
            $bytes += strlen($line);
            $count++;
        }
        $this->insert($batch);

        return $count;
    }

    /** Says why a copy can't be put back, by throwing: asked before the data of now is saved or deleted. */
    public function check(string $name): void
    {
        gzclose($this->open($name)[0]);
    }

    /**
     * Opens a copy that can be put back, past its first line, with what that line says.
     *
     * @return array{resource, array<string, mixed>}
     */
    private function open(string $name): array
    {
        $path = $this->copies->path($name) ?? throw new RuntimeException('No such copy.');
        if (! SavedCopies::isWhole($path)) {
            throw new RuntimeException('This copy is damaged: part of it is missing.');
        }
        $file = gzopen($path, 'rb') ?: throw new RuntimeException('Cannot read the copy.');
        $meta = json_decode((string) gzgets($file), true);
        // A newer version's copy holds what this one has no place for: it would be left out without a word.
        $unknown = array_diff($meta['migrations'] ?? [], DB::table('migrations')->pluck('migration')->all());
        $problem = match (true) {
            ($meta['app'] ?? null) !== 'twist-and-click' => 'This file is not a Twist and Click copy.',
            ($meta['format'] ?? self::FORMAT) > self::FORMAT, $unknown !== [] => (string) __('system.copy_newer', ['version' => $meta['version'] ?? '?']),
            default => null,
        };
        if ($problem !== null) {
            gzclose($file);
            throw new RuntimeException($problem);
        }

        return [$file, $meta];
    }

    /**
     * Today's sign-in details of every account, before a copy replaces them,
     * with what tells whose they are.
     *
     * @return list<Account>
     */
    private function accessNow(): array
    {
        $columns = array_values(array_intersect(self::ACCESS, Schema::getColumnListing('users')));

        return DB::table('users')->get(['id', 'email', 'role', 'created_at', 'erased_at', ...$columns])
            ->map(fn (object $user) => [
                'id' => (int) $user->id, 'email' => mb_strtolower((string) $user->email), 'role' => $user->role, 'created_at' => $user->created_at,
                'erased' => $user->erased_at !== null,
                'access' => array_intersect_key((array) $user, array_flip($columns)),
            ])->values()->all();
    }

    /**
     * After a break-in the natural move is to restore yesterday's copy: that
     * must not bring back the password that was stolen, or a manager who was
     * deactivated since. Accounts that exist now keep today's sign-in details.
     * The copy may come from another install, where the same number is somebody
     * else: it is the same account when it was also made at the same moment.
     * Only the accounts nobody is found for that way go by their email: an
     * address can have passed from one person to another since the copy.
     *
     * @param  list<Account>  $kept
     */
    private function keepAccess(array $kept): void
    {
        $restored = DB::table('users')->get(['id', 'email', 'role', 'created_at'])->keyBy('id');
        [$same, $others] = collect($kept)->partition(fn (array $now) => $now['created_at'] !== null
            && $restored->get($now['id'])?->created_at === $now['created_at']);
        foreach ($same as $now) {
            DB::table('users')->where('id', $now['id'])->update($now['access']);
        }
        $left = $restored->except($same->pluck('id')->all())->keyBy(fn (object $u) => mb_strtolower((string) $u->email));
        foreach ($others as $now) {
            $account = $left->get($now['email']);
            // Never a student's password on a manager's account.
            if ($account !== null && $account->role === $now['role']) {
                DB::table('users')->where('id', $account->id)->update($now['access']);
            }
        }
    }

    /**
     * A copy from before someone's data was deleted still has it. They asked
     * for it to go, so it goes again: putting a copy back never undoes that.
     *
     * @param  list<Account>  $kept
     */
    private function eraseAgain(array $kept): void
    {
        foreach (array_filter($kept, fn (array $now) => $now['erased']) as $now) {
            $person = User::query()->whereKey($now['id'])->whereNull('erased_at')->first();
            // The same account, not another install's with that number.
            if ($person !== null && $person->getRawOriginal('created_at') === $now['created_at']) {
                $this->erase->forget($person);
            }
        }
    }

    /**
     * Whoever has left since the copy was in their classes when it was made.
     * They leave again, as when they were deactivated: a student their
     * classes and spots, a teacher the dates of others they took over.
     */
    private function leaveAgain(): void
    {
        foreach (User::query()->where('active', false)->whereIn('role', [Role::Student->value, Role::Teacher->value])->get() as $person) {
            $person->isStudent() ? $this->enrolments->stopAll($person) : $this->substitutes->release($person, notify: false);
        }
    }

    /**
     * Inserts rows table by table, in the order the tables came.
     *
     * @param  array<string, list<array<string, mixed>>>  $batch
     */
    private function insert(array $batch): void
    {
        foreach ($batch as $table => $rows) {
            DB::table($table)->insert($rows);
        }
    }
}
