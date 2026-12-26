<?php

namespace Tests\Unit;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** The password rules every chosen password must pass. */
class PasswordRulesTest extends TestCase
{
    private function passes(string $password): bool
    {
        return Validator::make(['password' => $password], ['password' => Password::defaults()])->passes();
    }

    public static function weakPasswords(): array
    {
        return [
            'too short' => ['Ab1!xyz'],
            'no uppercase' => ['abcdef1!'],
            'no lowercase' => ['ABCDEF1!'],
            'no number' => ['Abcdefg!'],
            'no symbol' => ['Abcdefg1'],
            'too long' => ['Ab1!'.str_repeat('x', 125)],
        ];
    }

    #[DataProvider('weakPasswords')]
    public function test_weak_passwords_are_refused(string $password): void
    {
        $this->assertFalse($this->passes($password));
    }

    public function test_strong_passwords_pass(): void
    {
        $this->assertTrue($this->passes('Abcdef1!'));
        $this->assertTrue($this->passes('Señora bailón 7'));
        $this->assertTrue($this->passes('Ab1!'.str_repeat('x', 124)));
    }
}
