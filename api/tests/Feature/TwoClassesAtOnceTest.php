<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Room;
use App\Models\User;
use Illuminate\Testing\TestResponse;
use Tests\Support\SmallSchoolTestCase;

/**
 * Saving a weekly class that leaves someone with two classes at the same hour
 * says who, and is saved once the manager agrees. Today is Monday 11 January
 * 2027; Lindy hop is on Tuesdays and Balboa on Thursdays, both at 19:00.
 */
class TwoClassesAtOnceTest extends SmallSchoolTestCase
{
    private Room $small;

    private User $tom;

    protected function setUp(): void
    {
        parent::setUp();
        $this->small = Room::query()->create(['name' => 'Small']);
        $this->tom = User::factory()->teacher()->create(['name' => 'Tom']);
        $this->actingAs($this->manager);
    }

    /** @param  array<string, mixed>  $changes */
    private function change(array $changes, ?DanceClass $class = null): TestResponse
    {
        $class ??= $this->lindy;

        return $this->putJson("/api/manager/classes/{$class->id}", $changes + $class->fresh()->only([
            'discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes',
        ]));
    }

    public function test_moving_a_class_names_its_students_with_another_one_then(): void
    {
        foreach ([$this->eva, $this->ana] as $student) {
            $this->enrol($student, 'follower');
            $this->enrol($student, 'follower', $this->balboa);
        }
        $this->enrol($this->ben, 'leader');
        $toThursday = ['weekday' => 4, 'room_id' => $this->small->id];

        $this->change($toThursday)->assertStatus(409)
            ->assertJsonPath('confirm_required', true)
            ->assertJsonPath('message', "These people will have two classes at the same time.\nBalboa Beginners, at 19:00: Ana, Eva")
            ->assertJsonPath('impact.busy', 2);
        $this->assertSame(2, $this->lindy->fresh()->weekday);

        $this->change($toThursday + ['confirm' => true])->assertOk()->assertJsonPath('data.weekday', 4);
        // Known by now: something else about the class asks nothing.
        $this->change(['teacher_name' => 'Marta'])->assertOk();
    }

    public function test_only_while_they_are_in_both(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ana, 'follower', $this->balboa)->update(['ends_on' => '2027-01-31']);
        $toThursday = ['weekday' => 4, 'room_id' => $this->small->id];

        $this->change($toThursday + ['from' => '2027-01-20'])->assertStatus(409);
        $this->change($toThursday + ['from' => '2027-02-01'])->assertOk();
        // Taking that back is no trouble either.
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}/schedule-change")->assertOk();
    }

    public function test_a_long_list_says_how_many_more_there_are(): void
    {
        foreach (range(1, 10) as $n) {
            $student = User::factory()->create(['name' => sprintf('S%02d', $n)]);
            $this->enrol($student, 'follower');
            $this->enrol($student, 'follower', $this->balboa);
        }

        $this->change(['weekday' => 4, 'room_id' => $this->small->id])->assertStatus(409)
            ->assertJsonPath('message', "These people will have two classes at the same time.\nBalboa Beginners, at 19:00: S01, S02, S03, S04, S05, S06, S07, S08 and 2 more");
    }

    public function test_a_teacher_with_a_class_at_that_hour_is_named_too(): void
    {
        $this->change(['teacher_ids' => [$this->tom->id]], $this->balboa)->assertOk();
        $new = [
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'room_id' => $this->small->id,
            'weekday' => 4, 'starts_at' => '19:30', 'duration_minutes' => 60, 'teacher_ids' => [$this->tom->id],
        ];

        $this->postJson('/api/manager/classes', $new)->assertStatus(409)
            ->assertJsonPath('message', "These people will have two classes at the same time.\nBalboa Beginners, at 19:00: Tom");
        $this->assertSame(3, DanceClass::query()->count());
        $this->postJson('/api/manager/classes', $new + ['confirm' => true])->assertCreated();

        // Given to a class they do not teach yet, at the hour of one they do.
        $this->change(['weekday' => 4, 'room_id' => $this->small->id, 'starts_at' => '20:00', 'teacher_ids' => [$this->tom->id]])
            ->assertJsonValidationErrors('room_id');
        $other = Room::query()->create(['name' => 'Attic']);
        $this->change(['weekday' => 4, 'room_id' => $other->id, 'teacher_ids' => [$this->tom->id]])->assertStatus(409)->assertJsonPath('impact.busy', 1);
        // A class that is not on takes nobody's hour.
        $this->change(['weekday' => 4, 'room_id' => $other->id, 'teacher_ids' => [$this->tom->id], 'active' => false])->assertOk();
    }

    public function test_it_says_what_goes_with_the_dates_as_well(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ana, 'follower', $this->balboa);
        $this->actingAs($this->ana)->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-19')->id.'/absence')->assertCreated();

        $message = $this->actingAs($this->manager)->change(['weekday' => 4, 'room_id' => $this->small->id])->assertStatus(409)
            ->assertJsonPath('impact.absences', 1)->assertJsonPath('impact.busy', 1)->json('message');
        $this->assertStringContainsString('dates, 1 absence notice.', $message);
        $this->assertStringContainsString('Balboa Beginners, at 19:00: Ana', $message);
    }

    public function test_a_class_no_longer_given_or_never_attended_on_the_same_days_is_no_clash(): void
    {
        $toThursday = ['weekday' => 4, 'room_id' => $this->small->id];
        $this->enrol($this->ana, 'follower');
        $old = $this->enrol($this->ana, 'follower', $this->balboa);
        // They left Balboa last week.
        $old->update(['ends_on' => '2027-01-08']);
        $this->change($toThursday)->assertOk();

        // Still in it, but it is not given any more.
        $this->change(['weekday' => 2, 'room_id' => $this->lindy->room_id])->assertOk();
        $old->update(['ends_on' => null]);
        $this->balboa->update(['active' => false]);
        $this->change($toThursday)->assertOk();
    }
}
