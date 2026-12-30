<?php

namespace Tests\Feature;

use App\Models\AuditEvent;
use App\Models\User;
use App\Support\Security\ReadLimit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** How much one person may read in a minute, and the line it leaves in the activity log. */
class ReadLimitTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $ana;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool();
        $this->ana = User::factory()->create(['name' => 'Ana']);
        $this->travelTo('2027-01-11 10:00:00');
    }

    /** Someone who has read all they may this minute, but for a few. */
    private function hasRead(User $user, int $left): void
    {
        RateLimiter::increment(md5('reads'.'reads|'.$user->id), 60, ReadLimit::PER_MINUTE - $left);
    }

    public function test_reading_too_much_waits_for_the_next_minute(): void
    {
        $this->actingAs($this->ana)->getJson('/api/notices')->assertOk()
            ->assertHeader('X-RateLimit-Limit', ReadLimit::PER_MINUTE)
            ->assertHeader('X-RateLimit-Remaining', ReadLimit::PER_MINUTE - 1);

        $this->hasRead($this->ana, left: 2);
        $this->getJson('/api/notices')->assertOk();
        $this->getJson('/api/notices', ['Accept-Language' => 'en'])->assertStatus(429)
            ->assertHeader('Retry-After', 60)
            ->assertJsonPath('message', __('errors.too_many', locale: 'en'));
        // Pictures and videos count too; what a person writes has its own limit.
        $this->get('/api/recaps/1/video')->assertStatus(429);
        $this->postJson('/api/notices/seen')->assertSuccessful();
        // Somebody else is not held back.
        $this->actingAs(User::factory()->create())->getJson('/api/notices')->assertOk();

        $this->travel(61)->seconds();
        $this->actingAs($this->ana)->getJson('/api/notices')->assertOk();
    }

    /** What the file cache can leave when several requests start a minute at once. */
    public function test_a_count_that_lost_its_end_does_not_go_on_for_ever(): void
    {
        Cache::forever(md5('reads'.'reads|'.$this->ana->id), ReadLimit::PER_MINUTE - 1);

        $this->actingAs($this->ana);
        foreach (range(1, 3) as $ignored) {
            $this->getJson('/api/notices')->assertOk();
        }
        $this->assertSame(0, AuditEvent::query()->count());
    }

    public function test_the_activity_log_says_who_it_was_once_an_hour(): void
    {
        $told = fn () => AuditEvent::query()->orderBy('id')->get(['action', 'user_name', 'ip'])->toArray();
        $line = ['action' => 'too_many_reads', 'user_name' => 'Ana', 'ip' => '127.0.0.1'];

        $this->hasRead($this->ana, left: 1);
        $this->actingAs($this->ana)->getJson('/api/notices')->assertOk();
        $this->assertSame([], $told());

        foreach (range(1, 3) as $ignored) {
            $this->getJson('/api/notices')->assertStatus(429);
        }
        $this->assertSame([$line], $told());

        // Still at it some minutes later: known already.
        $this->travel(10)->minutes();
        $this->hasRead($this->ana, left: 0);
        $this->getJson('/api/notices')->assertStatus(429);
        $this->assertSame([$line], $told());

        $this->travel(51)->minutes();
        $this->hasRead($this->ana, left: 0);
        $this->getJson('/api/notices')->assertStatus(429);
        $this->assertSame([$line, $line], $told());
    }
}
