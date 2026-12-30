<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\Holiday;
use App\Support\Schedule\SessionScheduler;
use Tests\Support\SmallSchoolTestCase;

/** One class can start the minute another ends, in the same room or for the same person. */
class BackToBackTest extends SmallSchoolTestCase
{
    /** @return array<string, mixed> */
    private function times(string $start, array $with = []): array
    {
        return $with + ['starts_at' => $start, 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id];
    }

    public function test_a_class_can_start_when_the_one_before_it_ends(): void
    {
        $class = ['discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'weekday' => 2];
        $this->actingAs($this->manager);
        $this->postJson('/api/manager/classes', $this->times('19:59', $class))->assertUnprocessable();
        $this->postJson('/api/manager/classes', $this->times('18:01', $class))->assertUnprocessable();
        $this->postJson('/api/manager/classes', $this->times('20:00', $class))->assertCreated();
        $this->postJson('/api/manager/classes', $this->times('18:00', $class))->assertCreated();

        // The same when one date is moved, between the classes before and after.
        $url = '/api/manager/sessions/'.ClassSession::query()->where('date', '2027-01-12')->orderByDesc('starts_at')->firstOrFail()->id.'/times';
        $this->putJson($url, $this->times('19:30', ['notify' => false]))->assertUnprocessable()->assertJsonValidationErrors('room_id');
        $this->putJson($url, $this->times('17:00', ['notify' => false]))->assertOk();
        $this->putJson($url, $this->times('20:00', ['notify' => false]))->assertOk();
    }

    public function test_a_switched_off_class_keeps_no_room_busy(): void
    {
        $class = ['discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'weekday' => 2];
        $this->lindy->update(['active' => false]);
        $this->actingAs($this->manager)->postJson('/api/manager/classes', $this->times('19:00', $class))->assertCreated();
        // Nor is it stopped by the one that took its place, while it stays off.
        $this->putJson('/api/manager/classes/'.$this->lindy->id, $this->times('19:00', $class + ['active' => false]))->assertOk();
    }

    public function test_an_event_next_to_a_class_does_not_clash_with_it(): void
    {
        $clashes = fn (string $from, string $to) => $this->actingAs($this->manager)->postJson('/api/manager/events/conflicts', [
            'room_id' => $this->lindy->room_id, 'dates' => [['starts_on' => '2027-01-12', 'starts_at' => $from, 'ends_at' => $to]],
        ])->assertOk()->json('data.*.kind');
        $this->assertSame([[], [], ['class'], ['class']],
            [$clashes('18:00', '19:00'), $clashes('20:00', '21:00'), $clashes('18:00', '19:01'), $clashes('19:59', '21:00')]);
        Holiday::query()->create(['name' => 'Snow', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-12']);
        $this->assertSame(['holiday'], $clashes('10:00', '11:00'));
    }

    public function test_whoever_is_in_the_class_before_or_after_can_cover(): void
    {
        [$before, $after] = array_map(fn (string $time) => tap($this->lindy->replicate()->fill(['starts_at' => $time]))->save(), ['18:00', '20:00']);
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader', $before);
        $this->enrol($this->eva, 'leader', $after);
        $options = collect($this->actingAs($this->manager)
            ->getJson('/api/manager/sessions/'.$this->sessionOn('2027-01-12')->id.'/cover')->assertOk()->json('data.students'))->keyBy('name');
        // The same level as theirs is enough.
        $this->assertSame(['good', 'good'], [$options['Ben']['fit'], $options['Eva']['fit']]);
    }

    public function test_a_weekly_class_can_end_at_midnight_but_not_after_it(): void
    {
        $friday = ['weekday' => 5, 'starts_at' => '23:00', 'duration_minutes' => 60] + $this->lindy->only(['discipline_id', 'level_id', 'room_id']);
        $this->actingAs($this->manager);
        $this->postJson('/api/manager/classes', ['duration_minutes' => 75] + $friday)
            ->assertUnprocessable()->assertJsonValidationErrors('duration_minutes');
        $this->postJson('/api/manager/classes', $friday)->assertCreated();
    }
}
