<?php

namespace Tests\Unit;

use App\Enums\DanceRole;
use App\Support\Attendance\RoleCount;
use PHPUnit\Framework\TestCase;

class RoleCountTest extends TestCase
{
    public function test_people_without_a_role_are_only_in_the_total(): void
    {
        $count = RoleCount::of([DanceRole::Leader, null, DanceRole::Both, DanceRole::Leader]);

        $this->assertEquals(new RoleCount(leader: 2, both: 1, total: 4), $count);
        $this->assertEquals(new RoleCount(leader: 2, follower: 1, both: 1, total: 5), $count->plus(new RoleCount(follower: 1, total: 1)));
    }

    public function test_those_with_both_roles_fill_whichever_is_short(): void
    {
        $this->assertSame(['role' => 'follower', 'count' => 2], (new RoleCount(leader: 5, follower: 2, both: 1))->missing());
        $this->assertSame(['role' => 'leader', 'count' => 1], (new RoleCount(leader: 1, follower: 2))->missing());
        $this->assertNull((new RoleCount(leader: 3, follower: 2, both: 1))->missing());
        $this->assertNull((new RoleCount)->missing());
    }
}
