<?php

namespace Tests\Support;

use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\Grammars\SQLiteGrammar;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\PostCondition;

/**
 * Two people at once, in one process: just as a request is about to hold a
 * row and wait its turn, someone else's request does its whole work. What the
 * first one read before is then out of date, as it is after a real wait.
 *
 * The test fails too when the request never holds that row, which is how a
 * lock taken away by mistake shows on SQLite, where locks do nothing.
 *
 * The table to name is the one the app holds, not the one that changes:
 * `users` for `User::lock`, `settings` for `TimetableLock::change`.
 *
 * Both share one transaction here: when the first is refused, what the other
 * one did is undone too. Check the reason of the refusal, not what is saved.
 */
trait SomeoneElseFirst
{
    /** @var array<int, string> tables whose rows have not been held yet */
    private array $waiting = [];

    /** Runs $other just before the next query that holds rows of $table. */
    protected function someoneElseFirst(string $table, callable $other): void
    {
        $connection = DB::connection();
        if ($connection->getDriverName() === 'sqlite') {
            // SQLite leaves "for update" out: put it back as a comment, to see where it goes.
            $connection->setQueryGrammar(new class($connection) extends SQLiteGrammar
            {
                protected function compileLock(Builder $query, $value): string
                {
                    return '/* for update */';
                }
            });
        }

        $turn = count($this->waiting);
        $this->waiting[$turn] = $table;
        $connection->beforeExecuting(function (string $sql) use ($turn, $table, $other) {
            // MySQL quotes names with backticks.
            $holds = str_contains(str_replace('`', '"', $sql), "from \"{$table}\"") && str_contains($sql, 'for update');
            if ($holds && isset($this->waiting[$turn])) {
                unset($this->waiting[$turn]);
                $other();
            }
        });
    }

    #[PostCondition]
    protected function everyoneWaitedTheirTurn(): void
    {
        $this->assertSame([], $this->waiting, 'A request changed something without holding its rows first.');
    }
}
