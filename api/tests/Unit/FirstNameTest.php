<?php

namespace Tests\Unit;

use App\Support\Privacy\FirstName;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

class FirstNameTest extends TestCase
{
    #[TestWith(['Ana López', 'Ana'])]
    #[TestWith(['  Ana ', 'Ana'])]
    #[TestWith(["Ana\u{00a0}López", 'Ana'])]
    #[TestWith(["Ana\u{3000}López", 'Ana'])]
    #[TestWith(['López García, Ana María', 'Ana'])]
    #[TestWith(['López,Ana', 'Ana'])]
    #[TestWith(['Ana,', 'Ana'])]
    #[TestWith([',', ','])]
    #[TestWith(['', ''])]
    public function test_only_the_first_name(string $name, string $first): void
    {
        $this->assertSame($first, FirstName::of($name));
    }
}
