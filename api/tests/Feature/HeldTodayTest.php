<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Room;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * A class held earlier today is history: changes made that same evening leave
 * it alone. It is Tuesday 2027-01-12, 22:00 in Madrid; the class was at 19:00.
 */
class HeldTodayTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private DanceClass $class;

    private Term $term;

    private ClassSession $tonight;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->term = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->class = $this->makeClass();
        app(SessionScheduler::class)->syncAll();
        $this->tonight = ClassSession::query()->where('date', '2027-01-12')->sole();
        $lola = User::factory()->create();
        Enrolment::query()->create(['user_id' => $lola->id, 'dance_class_id' => $this->class->id, 'term_id' => $this->term->id, 'role' => 'follower']);
        Absence::query()->create(['user_id' => $lola->id, 'class_session_id' => $this->tonight->id, 'noticed_at' => now()]);

        CarbonImmutable::setTestNow('2027-01-12 21:00:00');
        $this->actingAs(User::factory()->manager()->create());
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function change(array $data)
    {
        return $this->putJson("/api/manager/classes/{$this->class->id}", $data
            + $this->class->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']));
    }

    /** @return list<string> */
    private function dates(): array
    {
        return ClassSession::query()->orderBy('date')->get()->map(fn (ClassSession $s) => $s->date->toDateString())->all();
    }

    public function test_a_new_weekday_starts_after_tonight(): void
    {
        // Nothing of tonight's goes, so there is nothing to confirm.
        $this->change(['weekday' => 4])->assertOk();

        $this->assertSame(['2027-01-05', '2027-01-12', '2027-01-14', '2027-01-21', '2027-01-28'], $this->dates());
        $this->assertSame(1, Absence::query()->count());
    }

    public function test_a_new_time_or_room_does_not_rewrite_tonight(): void
    {
        $small = Room::query()->create(['name' => 'Small']);
        $this->change(['starts_at' => '22:30', 'room_id' => $small->id])->assertOk();

        $this->assertSame('2027-01-12 18:00', $this->tonight->refresh()->starts_at->format('Y-m-d H:i'));
        $this->assertSame('Big', $this->tonight->place()->name);
        $next = ClassSession::query()->where('date', '2027-01-19')->sole();
        $this->assertSame(['21:30', 'Small'], [$next->starts_at->format('H:i'), $next->place()->name]);
    }

    public function test_a_holiday_for_today_does_not_cancel_the_class_already_held(): void
    {
        $this->postJson('/api/manager/holidays', ['name' => 'Storm', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-19'])->assertCreated();

        $this->assertSame('scheduled', $this->tonight->refresh()->status->value);
        $this->assertSame('cancelled', ClassSession::query()->where('date', '2027-01-19')->sole()->status->value);
    }

    public function test_a_class_or_term_that_began_today_has_history(): void
    {
        ClassSession::query()->where('date', '<', '2027-01-12')->delete();

        $this->deleteJson("/api/manager/classes/{$this->class->id}?confirm=1")->assertStatus(422);
        $this->deleteJson("/api/manager/terms/{$this->term->id}?confirm=1")->assertStatus(422);
    }

    public function test_a_new_hour_already_gone_by_leaves_tonights_class_as_it_was(): void
    {
        // Half past five in the afternoon: the class is at seven, and from now on at five.
        CarbonImmutable::setTestNow('2027-01-12 16:30:00');
        $small = Room::query()->create(['name' => 'Small']);
        $this->change(['starts_at' => '17:00', 'duration_minutes' => 90, 'room_id' => $small->id])->assertOk();

        $tonight = $this->tonight->fresh();
        $this->assertSame('2027-01-12 18:00:00', (string) $tonight->starts_at);
        $this->assertSame('2027-01-12 19:00:00', (string) $tonight->ends_at);
        $this->assertSame('Big', $tonight->place()->name);
        $next = ClassSession::query()->where('date', '2027-01-19')->sole();
        $this->assertSame('2027-01-19 16:00:00', (string) $next->starts_at);
        $this->assertSame('2027-01-19 17:30:00', (string) $next->ends_at);
        $this->assertSame('Small', $next->place()->name);
        $this->assertSame(1, Absence::query()->count());

        // Saved again, it still stays.
        $this->change(['starts_at' => '16:00'])->assertOk();
        $this->assertSame('2027-01-12 18:00:00', (string) $this->tonight->fresh()->starts_at);
    }

    public function test_an_hour_still_to_come_moves_tonights_class(): void
    {
        CarbonImmutable::setTestNow('2027-01-12 16:30:00');
        $this->change(['starts_at' => '20:00'])->assertOk();
        $this->assertSame('2027-01-12 19:00:00', (string) $this->tonight->fresh()->starts_at);
    }
}
