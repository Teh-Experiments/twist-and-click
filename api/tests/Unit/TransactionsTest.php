<?php

namespace Tests\Unit;

use Illuminate\Support\Str;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Finder\Finder;

/**
 * Two people saving at the same moment can make the database give up on one of
 * them (a deadlock). It asks to be tried again, so every transaction says how
 * many times; without it the person gets an error page.
 */
class TransactionsTest extends TestCase
{
    /** Always inside TimetableLock::change(), which tries again itself, or with nobody else in the app. */
    private const ELSEWHERE = [
        'Support/Schedule/SessionScheduler.php', 'Support/Schedule/ScheduleChanges.php', 'Support/Schedule/TermDates.php',
        'Support/System/DatabaseRestore.php', 'Support/Demo/DemoMode.php', 'Support/Demo/DemoSchool.php',
    ];

    public function test_every_transaction_is_tried_again_after_a_deadlock(): void
    {
        $once = [];
        $found = 0;
        foreach (Finder::create()->files()->in(__DIR__.'/../../app')->name('*.php') as $file) {
            foreach ($this->transactions($file->getContents()) as $call) {
                $found++;
                if (! str_starts_with(Str::afterLast($call, ', '), 'attempts:')) {
                    $once[] = str_replace('\\', '/', $file->getRelativePathname());
                }
            }
        }

        $this->assertGreaterThan(20, $found);
        $this->assertSame([], array_values(array_diff($once, self::ELSEWHERE)));
    }

    /** @return list<string> each DB::transaction(...) call, whole */
    private function transactions(string $code): array
    {
        $calls = [];
        foreach (array_slice(explode('DB::transaction(', $code), 1) as $rest) {
            $depth = 1;
            for ($end = 0; $depth > 0 && $end < strlen($rest); $end++) {
                $depth += ['(' => 1, ')' => -1][$rest[$end]] ?? 0;
            }
            $calls[] = substr($rest, 0, $end);
        }

        return $calls;
    }
}
