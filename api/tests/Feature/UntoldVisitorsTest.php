<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Holiday;
use App\Models\Room;
use App\Models\SessionVisitor;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Whoever changes dates sees which visitors to tell, since the app can't
 * write to them. Today is Monday 2027-01-04; Lindy hop is on Tuesdays at
 * 19:00, and Ana and Rui come on the 12th and the 19th.
 */
class UntoldVisitorsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private const BOTH = "The app can't write to visitors. Tell them yourself: Ana (Tuesday 12 January), Rui (Tuesday 19 January).";

    private const RUI = "The app can't write to visitors. Tell them yourself: Rui (Tuesday 19 January).";

    private DanceClass $lindy;

    private Term $winter;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->lindy = $this->makeClass();
        app(SessionScheduler::class)->syncAll();
        $this->on('2027-01-12')->visitors()->create(['name' => 'Ana', 'role' => 'leader']);
        $this->on('2027-01-19')->visitors()->create(['name' => 'Rui', 'role' => 'leader']);
        $this->actingAs(User::factory()->manager()->create());
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function on(string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('date', $date)->firstOrFail();
    }

    private function change(array $data)
    {
        return $this->putJson("/api/manager/classes/{$this->lindy->id}", $data);
    }

    public function test_a_holiday_says_who_visits_the_dates_it_cancels_or_puts_back_on(): void
    {
        $this->getJson('/api/manager/holidays/preview?starts_on=2027-01-11&ends_on=2027-01-13')->assertOk()
            ->assertJsonPath('visitors', [['name' => 'Ana', 'date' => '2027-01-12']]);
        $this->getJson('/api/manager/holidays/preview?starts_on=2027-01-05&ends_on=2027-01-05')->assertJsonPath('visitors', []);

        $this->postJson('/api/manager/holidays', ['name' => 'Snow', 'starts_on' => '2027-01-11', 'ends_on' => '2027-01-20'])->assertCreated();
        $id = Holiday::query()->sole()->id;
        $this->getJson("/api/manager/holidays/preview?holiday_id={$id}")
            ->assertJsonPath('visitors', [['name' => 'Ana', 'date' => '2027-01-12'], ['name' => 'Rui', 'date' => '2027-01-19']]);
        // Shorter, only the second class is back on.
        $this->getJson("/api/manager/holidays/preview?holiday_id={$id}&starts_on=2027-01-11&ends_on=2027-01-13")
            ->assertJsonPath('visitors', [['name' => 'Rui', 'date' => '2027-01-19']]);
    }

    public function test_another_hour_length_or_room_asks_first_naming_them(): void
    {
        $room = Room::query()->create(['name' => 'Small'])->id;
        foreach ([['starts_at' => '20:30'], ['duration_minutes' => 90], ['room_id' => $room]] as $data) {
            $this->change($data)->assertConflict()->assertJsonPath('message', self::BOTH)->assertJsonPath('impact.visitors', 0);
        }
        $this->assertSame('19:00', $this->lindy->refresh()->starts_at);
        $this->change(['starts_at' => '20:30', 'from' => '2027-01-14'])->assertConflict()->assertJsonPath('message', self::RUI);
        $this->change(['starts_at' => '20:30', 'confirm' => true])->assertOk();
        $this->assertSame(2, SessionVisitor::query()->count());
        // Nothing about when or where: nobody to tell.
        $this->change(['open_spots_blocked' => true])->assertOk();
    }

    public function test_a_date_that_stays_as_it_is_or_is_cancelled_has_nobody_to_tell(): void
    {
        $this->on('2027-01-12')->update(['own_starts_at' => '21:00', 'starts_at' => '2027-01-12 20:00:00', 'ends_at' => '2027-01-12 21:00:00']);
        $this->change(['starts_at' => '20:30'])->assertConflict()->assertJsonPath('message', self::RUI);
        $this->on('2027-01-19')->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->change(['starts_at' => '20:30'])->assertOk();
    }

    public function test_dates_that_go_name_them_before_their_names_go_too(): void
    {
        $this->change(['weekday' => 4])->assertConflict()->assertJsonPath('impact.visitors', 2)
            ->assertJsonPath('message', "This change removes from the class: 4 dates, 2 visitors.\n\n".self::BOTH);
        $this->change(['active' => false])->assertConflict()
            ->assertJsonPath('message', "This change removes from the class: 4 dates, 2 visitors.\n\n".self::BOTH);
        $shorter = $this->putJson("/api/manager/terms/{$this->winter->id}", ['ends_on' => '2027-01-15'])->assertConflict()->json('message');
        $this->assertStringEndsWith("\n\n".self::RUI, $shorter);
        $deleted = $this->deleteJson("/api/manager/terms/{$this->winter->id}")->assertConflict()->json('message');
        $this->assertStringEndsWith("\n\n".self::BOTH, $deleted);
    }
}
