<?php

namespace Tests\Unit;

use App\Support\Security\Minisign;
use PHPUnit\Framework\TestCase;

/** Signatures made with the real minisign tool (tests/Fixtures/minisign). */
class MinisignTest extends TestCase
{
    private function fixture(string $name): string
    {
        return (string) file_get_contents(__DIR__.'/../Fixtures/minisign/'.$name);
    }

    public function test_accepts_both_signature_kinds_from_the_right_key(): void
    {
        $key = $this->fixture('test.pub');

        $this->assertTrue(Minisign::verify($this->fixture('latest.json'), $this->fixture('latest.json.minisig'), $key));
        $this->assertTrue(Minisign::verify($this->fixture('legacy.json'), $this->fixture('legacy.json.minisig'), $key));
        $keyLine = explode("\n", trim($key))[1];
        $this->assertTrue(Minisign::verify($this->fixture('latest.json'), $this->fixture('latest.json.minisig'), $keyLine), 'The key line alone is enough.');
    }

    public function test_refuses_changed_files_comments_and_other_keys(): void
    {
        $key = $this->fixture('test.pub');
        $data = $this->fixture('latest.json');
        $signature = $this->fixture('latest.json.minisig');

        $this->assertFalse(Minisign::verify($data.' ', $signature, $key));
        $this->assertFalse(Minisign::verify($data, str_replace('twist-and-click 9.9.9', 'twist-and-click 9.9.8', $signature), $key));
        $this->assertFalse(Minisign::verify($data, $signature, 'RWQf6LRCGA9i53mlYecO4IzT51TGPpvWucNSCh1CBM0QTaLn73Y7GFO3'));
        $this->assertFalse(Minisign::verify($data, 'nonsense', $key));
        $this->assertFalse(Minisign::verify($data, $signature, 'not a key'));
    }

    public function test_refuses_a_signature_cut_short_or_of_a_kind_it_does_not_know(): void
    {
        $key = $this->fixture('test.pub');
        $data = $this->fixture('latest.json');
        $lines = explode("\n", trim($this->fixture('latest.json.minisig')));
        $with = fn (int $line, string $text) => implode("\n", array_replace($lines, [$line => $text]));

        // The signature itself, or the one over the comment, is not whole.
        $this->assertFalse(Minisign::verify($data, $with(1, substr($lines[1], 0, 40)), $key));
        $this->assertFalse(Minisign::verify($data, $with(3, base64_encode('short')), $key));
        // Signed in some way this app has never heard of.
        $this->assertFalse(Minisign::verify($data, $with(1, base64_encode('XX'.substr((string) base64_decode($lines[1]), 2))), $key));
    }
}
