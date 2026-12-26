<?php

namespace Database\Factories;

use App\Enums\Role;
use App\Enums\TeacherScope;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => Role::Student,
            'active' => true,
            'locale' => null,
            'remember_token' => Str::random(10),
        ];
    }

    public function manager(): static
    {
        return $this->state(fn () => ['role' => Role::Manager]);
    }

    public function teacher(TeacherScope $scope = TeacherScope::Assigned): static
    {
        return $this->state(fn () => ['role' => Role::Teacher, 'teacher_scope' => $scope]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['active' => false]);
    }
}
