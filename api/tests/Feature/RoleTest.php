<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoleTest extends TestCase
{
    use RefreshDatabase;

    public function test_manager_can_reach_manager_routes(): void
    {
        $this->actingAs(User::factory()->manager()->create())
            ->getJson('/api/manager/rooms')
            ->assertOk();
    }

    public function test_student_is_forbidden_from_manager_routes(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/api/manager/rooms')
            ->assertForbidden();
    }
}
