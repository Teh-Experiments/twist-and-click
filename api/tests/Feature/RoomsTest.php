<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Room;
use App\Support\Schedule\SessionScheduler;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** One class at a time in a room: every week, on a date moved to another hour or room, and during holidays that may still go. */
class RoomsTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    /** @return array<string, mixed> */
    private function weekly(DanceClass $class, array $changes = []): array
    {
        return $changes + $class->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']);
    }

    /** Moves one date, then closes the school that day. Answers with the holiday's address. */
    private function movedAndThenAHoliday(ClassSession $date, string $at): string
    {
        $this->actingAs($this->manager)->putJson("/api/manager/sessions/{$date->id}/times", [
            'starts_at' => $at, 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id,
        ])->assertOk();
        $day = $date->date->toDateString();

        return '/api/manager/holidays/'.$this->postJson('/api/manager/holidays', ['name' => 'Fair', 'starts_on' => $day, 'ends_on' => $day])->assertCreated()->json('id');
    }

    public function test_a_weekly_class_cannot_take_a_room_another_class_was_moved_to_for_a_day(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/sessions/{$this->sessionOn('2027-01-20', $this->solo)->id}/times", [
            'starts_at' => '17:00', 'duration_minutes' => 60, 'room_id' => $this->solo->room_id,
        ])->assertOk();

        $at = ['weekday' => 3, 'starts_at' => '17:30'];
        $this->postJson('/api/manager/classes', $this->weekly($this->lindy, $at))->assertUnprocessable()
            ->assertJsonPath('errors.room_id.0', 'On 20 January the room is already taken at 17:00 by Solo jazz Beginners.');
        // Another hour, another day, or from the week after: free.
        $this->postJson('/api/manager/classes', $this->weekly($this->lindy, ['starts_at' => '18:00'] + $at))->assertCreated();
        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly($this->lindy, $at))->assertUnprocessable();
        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly($this->lindy, ['starts_at' => '17:00', 'from' => '2027-01-21'] + $at))->assertOk();
        // The class that was moved can be saved: its own dates don't count.
        $this->putJson("/api/manager/classes/{$this->solo->id}", $this->weekly($this->solo, ['duration_minutes' => 45]))->assertOk();
    }

    public function test_a_date_with_an_hour_of_its_own_does_not_follow_its_class_into_a_taken_room(): void
    {
        $small = $this->makeClass(at: '19:30', room: 'Small')->room_id;
        app(SessionScheduler::class)->syncAll();
        $date = $this->sessionOn('2027-01-19');
        $this->actingAs($this->manager)->putJson("/api/manager/sessions/{$date->id}/times", [
            'starts_at' => '19:15', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id,
        ])->assertOk();

        // Every other week the room is free at nine, but not that day at a quarter past seven.
        $at = $this->weekly($this->lindy, ['room_id' => $small, 'starts_at' => '21:00']);
        $save = fn (array $changes = []) => $this->putJson("/api/manager/classes/{$this->lindy->id}", $changes + $at);
        $save()->assertUnprocessable()
            ->assertJsonPath('errors.room_id.0', 'On 19 January the room is already taken at 19:30 by Lindy hop Beginners.');
        $save(['from' => '2027-01-20'])->assertOk();
        $this->assertSame($this->lindy->room_id, $date->fresh()->place()->id);
        // On another weekday that date goes.
        $save(['weekday' => 5, 'confirm' => true])->assertOk();
    }

    public function test_a_date_moved_to_a_room_keeps_it_during_a_holiday_that_may_be_deleted(): void
    {
        $holiday = $this->movedAndThenAHoliday($this->sessionOn('2027-01-20', $this->solo), '17:00');

        $at = $this->weekly($this->lindy, ['weekday' => 3, 'starts_at' => '17:30']);
        $taken = 'On 20 January the room is already taken at 17:00 by Solo jazz Beginners.';
        $this->postJson('/api/manager/classes', $at)->assertUnprocessable()->assertJsonPath('errors.room_id.0', $taken);
        // Nor a class of that weekday, whose own date the holiday cancels too.
        $new = $this->postJson('/api/manager/classes', ['starts_at' => '20:30'] + $at)->assertCreated()->json('data.id');
        $this->putJson("/api/manager/classes/{$new}", $at)->assertUnprocessable()->assertJsonPath('errors.room_id.0', $taken);

        $this->deleteJson($holiday)->assertOk();
        $this->assertSame(['17:00', '20:30'], ClassSession::query()->where('date', '2027-01-20')->where('status', 'scheduled')->orderBy('starts_at')
            ->get()->map(fn (ClassSession $s) => $s->starts_at->setTimezone('Europe/Madrid')->format('H:i'))->all());
    }

    public function test_a_moved_date_does_not_follow_its_class_into_a_taken_room_during_a_holiday(): void
    {
        $small = $this->makeClass(at: '19:30', room: 'Small')->room_id;
        app(SessionScheduler::class)->syncAll();
        $holiday = $this->movedAndThenAHoliday($this->sessionOn('2027-01-19'), '19:15');

        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly($this->lindy, ['room_id' => $small, 'starts_at' => '21:00']))
            ->assertUnprocessable()->assertJsonPath('errors.room_id.0', 'On 19 January the room is already taken at 19:30 by Lindy hop Beginners.');
        $this->deleteJson($holiday)->assertOk();
        $this->assertSame('Big', $this->sessionOn('2027-01-19')->place()->name);
    }

    public function test_a_moved_date_cancelled_during_a_holiday_gives_its_room_back_for_good(): void
    {
        $date = $this->sessionOn('2027-01-20', $this->solo);
        $holiday = $this->movedAndThenAHoliday($date, '17:00');
        $at = $this->weekly($this->lindy, ['weekday' => 3, 'starts_at' => '17:30']);
        $this->postJson('/api/manager/classes', $at)->assertUnprocessable();

        $this->patchJson("/api/manager/sessions/{$date->id}", ['status' => 'cancelled'])->assertOk();
        $this->assertNull($date->refresh()->holiday_id);
        $this->postJson('/api/manager/classes', $at)->assertCreated();
        $this->deleteJson($holiday)->assertOk();
        $this->assertSame(['cancelled', 'manual', null], [$date->refresh()->status->value, $date->cancel_reason->value, $date->holiday_id]);
    }

    public function test_two_classes_do_not_get_the_same_room_and_hour(): void
    {
        $friday = fn () => $this->postJson('/api/manager/classes', $this->weekly($this->lindy, ['weekday' => 5]));
        $this->actingAs($this->manager);
        $this->someoneElseFirst('settings', fn () => $friday()->assertCreated());

        $friday()->assertUnprocessable()->assertJsonValidationErrors('room_id');
    }
}
