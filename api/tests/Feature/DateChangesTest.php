<?php

namespace Tests\Feature;

use App\Mail\SessionMoved;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\Support\SmallSchoolTestCase;

/**
 * Another time or room for one date of a weekly class. Lindy hop is on
 * Tuesdays at 19:00 in the big room; today is Monday 11 January.
 */
class DateChangesTest extends SmallSchoolTestCase
{
    private Room $small;

    private ClassSession $date;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->small = Room::query()->create(['name' => 'Small']);
        $this->date = $this->sessionOn('2027-01-19');
        $this->enrol($this->ana, 'follower');
    }

    /** @param  array<string, mixed>  $data */
    private function change(array $data, ?ClassSession $session = null): TestResponse
    {
        return $this->actingAs($this->manager)->putJson('/api/manager/sessions/'.($session ?? $this->date)->id.'/times', $data + [
            'starts_at' => '19:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id,
        ]);
    }

    public function test_only_that_date_changes_and_everyone_sees_it(): void
    {
        $this->change(['starts_at' => '20:30', 'duration_minutes' => 45, 'room_id' => $this->small->id])->assertOk()
            ->assertJsonPath('data.start', '20:30')->assertJsonPath('data.end', '21:15')
            ->assertJsonPath('data.class.room.name', 'Small')
            ->assertJsonPath('data.usual', ['start' => '19:00', 'end' => '20:00', 'duration_minutes' => 60, 'room' => ['id' => $this->lindy->room_id, 'name' => 'Big']])
            ->assertJsonPath('emails', null);

        $seen = $this->actingAs($this->ana)->getJson('/api/student/sessions?from=2027-01-12&to=2027-01-26')->assertOk();
        $this->assertSame(['19:00', '20:30', '19:00'], $seen->json('data.*.start'));
        $this->assertSame(['Big', 'Small', 'Big'], $seen->json('data.*.class.room.name'));
        $this->assertSame([null, '19:00', null], [$seen->json('data.0.usual'), $seen->json('data.1.usual.start'), $seen->json('data.2.usual')]);
        // The deadline for a notice moves with it: 20:30 Madrid is 19:30 UTC, minus 4 hours.
        $this->assertSame('2027-01-19T15:30:00Z', $seen->json('data.1.deadline'));
    }

    public function test_it_outlives_changes_of_the_weekly_class_and_can_be_put_back(): void
    {
        $this->change(['starts_at' => '20:30'])->assertOk();
        // The room is not its own, so it follows the class; the time stays.
        $this->lindy->update(['room_id' => $this->small->id, 'starts_at' => '18:00']);
        app(SessionScheduler::class)->syncClass($this->lindy->fresh());
        $date = $this->date->fresh();
        $this->assertSame('19:30', $date->starts_at->format('H:i'));
        $this->assertSame('Small', $date->place()->name);
        $this->assertSame('17:00', $this->sessionOn('2027-01-26')->starts_at->format('H:i'));

        $this->change(['starts_at' => '18:00', 'room_id' => $this->small->id])->assertOk()->assertJsonPath('data.usual', null);
        $this->assertFalse($this->date->fresh()->hasOwnTimes());
    }

    public function test_the_people_of_that_date_are_told_with_the_note(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $teacher = User::factory()->teacher()->create();
        $this->lindy->teachers()->attach($teacher);

        $this->change(['room_id' => $this->small->id, 'notify' => true, 'note' => 'The floor is being *fixed*'])->assertOk()
            ->assertJsonPath('emails', ['sent' => 1, 'teachers' => 1, 'mail_configured' => true]);
        $mail = OutboxMessage::query()->where('user_id', $this->ana->id)->where('kind', 'date_change')->sole();
        $this->assertSame('Change to Lindy hop Beginners: Tuesday 19 January', $mail->subject);
        Mail::assertSent(SessionMoved::class, 2);
        $html = Mail::sent(SessionMoved::class, fn (SessionMoved $m) => $m->hasTo($this->ana->email))->sole()->render();
        $this->assertStringContainsString('19:00–20:00 (Big)', $html);
        $this->assertStringContainsString('19:00–20:00 (Small)', $html);
        $this->assertStringContainsString('The floor is being *fixed*', $html);

        // Saving the same again changes nothing, so nobody is written to.
        $this->change(['room_id' => $this->small->id, 'notify' => true])->assertOk()->assertJsonPath('emails', null);
        Mail::assertSent(SessionMoved::class, 2);
    }

    public function test_what_it_refuses(): void
    {
        // Balboa moves to Tuesdays at 20:00, in the big room.
        $this->balboa->update(['weekday' => 2, 'starts_at' => '20:00']);
        app(SessionScheduler::class)->syncClass($this->balboa);
        $this->change(['starts_at' => '19:30'])->assertJsonValidationErrorFor('room_id')
            ->assertJsonFragment(['message' => 'The room is already taken at 20:00 by Balboa Beginners.']);
        $this->change(['starts_at' => '19:30', 'room_id' => $this->small->id])->assertOk();
        $this->change(['starts_at' => '23:30'])->assertJsonValidationErrorFor('duration_minutes');

        $this->change(['starts_at' => '20:30'], $this->sessionOn('2027-01-05'))->assertUnprocessable();
        $this->date->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->change(['starts_at' => '18:00'])->assertUnprocessable();
        $today = $this->sessionOn('2027-01-12');
        CarbonImmutable::setTestNow('2027-01-12 10:00:00');
        $this->change(['starts_at' => '09:00'], $today)->assertJsonValidationErrorFor('starts_at');
    }

    public function test_a_room_with_a_date_to_come_cannot_be_removed(): void
    {
        $this->change(['room_id' => $this->small->id])->assertOk();
        $this->actingAs($this->manager)->deleteJson("/api/manager/rooms/{$this->small->id}")->assertUnprocessable();
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->deleteJson("/api/manager/rooms/{$this->small->id}")->assertNoContent();
        $this->assertNull($this->date->fresh()->own_room_id);
        // A date that has gone by does not say what was usual: the class may have changed since.
        $this->getJson("/api/manager/sessions/{$this->date->id}")->assertOk()->assertJsonPath('data.usual', null);
    }

    public function test_a_cancelled_date_is_not_put_back_in_a_room_that_is_taken(): void
    {
        $other = DanceClass::query()->create(['discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'room_id' => $this->lindy->room_id, 'weekday' => 2, 'starts_at' => '20:30', 'duration_minutes' => 60]);
        app(SessionScheduler::class)->syncAll();
        $moved = $this->sessionOn('2027-01-19', $other);
        $url = "/api/manager/sessions/{$this->date->id}";
        $this->actingAs($this->manager)->patchJson($url, ['status' => 'cancelled', 'notify' => false])->assertOk();
        $this->change(['starts_at' => '19:00'], $moved)->assertOk();

        $this->patchJson($url, ['status' => 'scheduled', 'notify' => false])->assertUnprocessable()
            ->assertJsonPath('message', __('school.room_busy', ['time' => '19:00', 'class' => $other->fresh()->title()]));
        $this->change(['starts_at' => '20:30'], $moved->fresh())->assertOk();
        $this->patchJson($url, ['status' => 'scheduled', 'notify' => false])->assertOk();
    }

    public function test_one_date_can_end_at_midnight_but_not_after_it(): void
    {
        $url = '/api/manager/sessions/'.$this->sessionOn('2027-01-12')->id.'/times';
        $times = ['starts_at' => '23:00', 'room_id' => $this->lindy->room_id, 'notify' => false];
        $this->actingAs($this->manager);
        $this->putJson($url, $times + ['duration_minutes' => 75])->assertUnprocessable()->assertJsonValidationErrors('duration_minutes');
        $this->putJson($url, $times + ['duration_minutes' => 60])->assertOk()->assertJsonPath('data.end', '00:00');
    }

    public function test_a_date_that_was_held_keeps_its_time(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/sessions/'.$this->sessionOn('2027-01-05')->id.'/times', [
            'starts_at' => '20:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id, 'notify' => false,
        ])->assertUnprocessable()->assertJsonPath('message', __('school.date_started'));
    }
}
