<?php

namespace Tests\Unit;

use App\Support\Schedule\ICalendar;
use PHPUnit\Framework\TestCase;

class ICalendarTest extends TestCase
{
    public function test_text_is_escaped(): void
    {
        $this->assertSame('Swing\, tango\; salsa\nC:\\\\dance', ICalendar::text("Swing, tango; salsa\r\nC:\\dance"));
    }

    public function test_long_lines_go_on_in_the_next_without_splitting_a_character(): void
    {
        $line = 'SUMMARY:'.str_repeat('ñandú ', 30);
        $file = ICalendar::file([$line, 'END:VEVENT']);

        foreach (explode("\r\n", $file) as $written) {
            $this->assertLessThanOrEqual(75, strlen($written));
            $this->assertTrue(mb_check_encoding($written, 'UTF-8'));
        }
        $this->assertSame($line."\r\nEND:VEVENT\r\n", str_replace("\r\n ", '', $file));
    }
}
