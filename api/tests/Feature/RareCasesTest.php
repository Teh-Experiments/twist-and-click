<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureActiveUser;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\Enrolments;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

/** Records that must stay right in cases a school rarely meets: dates put back on, pages opened a while ago, two people at once. */
class RareCasesTest extends CouplesTestCase
{
    /** Another Lindy hop class at the same hour as the first one, in its own room. */
    private function sameHour(): DanceClass
    {
        $class = DanceClass::query()->create([
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id,
            'room_id' => Room::query()->create(['name' => 'Small'])->id, 'weekday' => 2, 'starts_at' => '19:30', 'duration_minutes' => 60,
        ]);
        app(SessionScheduler::class)->syncClass($class);

        return $class;
    }

    /** @return array<string, mixed> */
    private function weekly(DanceClass $class, array $changes = []): array
    {
        return $changes + $class->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']);
    }

    private function comingTo(ClassSession $session): int
    {
        return $this->getJson("/api/manager/sessions/{$session->id}")->json('data.counts.coming.total');
    }

    public function test_a_class_back_on_takes_back_the_spot_its_student_took_meanwhile(): void
    {
        $other = $this->sameHour();
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower', $other);
        [$mine, $theirs] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-12', $other)];

        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$mine->id}", ['status' => 'cancelled'])->assertJsonPath('spots_freed', 0);
        $this->postJson("/api/manager/sessions/{$theirs->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $this->patchJson("/api/manager/sessions/{$mine->id}", ['status' => 'scheduled'])->assertOk()->assertJsonPath('spots_freed', 1);
        $this->assertSame([1, 1], [$this->comingTo($mine), $this->comingTo($theirs)]);

        // The same when it is a holiday that goes, and she joined the class while it was off.
        Enrolment::query()->where('user_id', $this->ana->id)->delete();
        $this->postJson("/api/manager/sessions/{$theirs->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Fair', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-12'])->json('id');
        $this->enrol($this->ana, 'leader');
        $this->deleteJson("/api/manager/holidays/{$id}")->assertOk();
        $this->assertSame([1, 1], [$this->comingTo($mine), $this->comingTo($theirs)]);

        // Or that changes its days.
        Enrolment::query()->where('user_id', $this->ana->id)->delete();
        $this->postJson("/api/manager/sessions/{$theirs->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Fair', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-12'])->json('id');
        $this->enrol($this->ana, 'leader');
        $this->putJson("/api/manager/holidays/{$id}", ['name' => 'Fair', 'starts_on' => '2027-01-14', 'ends_on' => '2027-01-14'])->assertOk();
        $this->assertSame([1, 1], [$this->comingTo($mine), $this->comingTo($theirs)]);
    }

    public function test_someone_who_only_covered_the_class_keeps_the_spot_they_took_later(): void
    {
        $other = $this->sameHour();
        $this->enrol($this->ben, 'follower');
        $this->enrol($this->eva, 'follower', $other);
        [$first, $second] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-12', $other)];
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$first->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $this->patchJson("/api/manager/sessions/{$first->id}", ['status' => 'cancelled'])->assertOk();
        $this->postJson("/api/manager/sessions/{$second->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $this->patchJson("/api/manager/sessions/{$first->id}", ['status' => 'scheduled'])->assertJsonPath('spots_freed', 0);

        $this->assertSame([$second->id], SpotClaim::query()->active()->pluck('class_session_id')->all());
    }

    public function test_who_loses_their_spot_in_a_class_back_on_is_not_told_they_are_expected(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        Mail::fake();
        $other = $this->sameHour();
        $this->enrol($this->ben, 'follower');
        $this->enrol($this->eva, 'follower', $other);
        [$first, $second] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-12', $other)];
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$first->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $this->patchJson("/api/manager/sessions/{$first->id}", ['status' => 'cancelled', 'notify' => false])->assertOk();
        $this->postJson("/api/manager/sessions/{$second->id}/cover", ['user_id' => $this->ana->id])->assertCreated();

        $this->patchJson("/api/manager/sessions/{$first->id}", ['status' => 'scheduled'])->assertJsonPath('emails.sent', 1);
        $this->assertSame([$this->ben->id], OutboxMessage::query()->where('kind', 'back_on')->pluck('user_id')->all());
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
        $small = $this->sameHour()->room_id;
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

    /** Moves one date, then closes the school that day. Answers with the holiday's address. */
    private function movedAndThenAHoliday(ClassSession $date, string $at): string
    {
        $this->actingAs($this->manager)->putJson("/api/manager/sessions/{$date->id}/times", [
            'starts_at' => $at, 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id,
        ])->assertOk();
        $day = $date->date->toDateString();

        return '/api/manager/holidays/'.$this->postJson('/api/manager/holidays', ['name' => 'Fair', 'starts_on' => $day, 'ends_on' => $day])->assertCreated()->json('id');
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
        $small = $this->sameHour()->room_id;
        $holiday = $this->movedAndThenAHoliday($this->sessionOn('2027-01-19'), '19:15');

        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly($this->lindy, ['room_id' => $small, 'starts_at' => '21:00']))
            ->assertUnprocessable()->assertJsonPath('errors.room_id.0', 'On 19 January the room is already taken at 19:30 by Lindy hop Beginners.');
        $this->deleteJson($holiday)->assertOk();
        $this->assertSame('Big', $this->sessionOn('2027-01-19')->place()->name);
    }

    public function test_a_couple_separated_by_the_school_stays_apart_when_one_comes_back(): void
    {
        $mine = $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $couple = $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $this->deleteJson("/api/manager/couples/{$couple}")->assertNoContent();
        $this->deleteJson("/api/manager/enrolments/{$mine->id}")->assertOk();
        $this->putJson("/api/manager/enrolments/{$mine->id}", ['ends_on' => null])->assertOk();

        $this->assertSame('2027-01-19', ClassCouple::query()->sole()->ends_on?->toDateString());
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->assertSame(['Ana' => null, 'Ben' => null], $this->partners());
    }

    public function test_a_couple_no_longer_linked_does_not_swap_roles(): void
    {
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $couple = $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $this->postJson("/api/manager/couples/{$couple}/swap-roles")->assertNoContent();
        $this->deleteJson("/api/manager/couples/{$couple}")->assertNoContent();

        $this->postJson("/api/manager/couples/{$couple}/swap-roles")->assertJsonValidationErrors('partner');
        $this->assertSame(4, Enrolment::query()->count());
    }

    public function test_an_evening_covered_before_joining_the_class_counts_once(): void
    {
        $this->enrol($this->ben, 'follower');
        $date = $this->sessionOn('2027-01-12');
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$date->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $ana = fn () => collect($this->getJson("/api/manager/stats?term_id={$this->term->id}")->json('students'))->firstWhere('name', 'Ana');
        $this->assertSame([0, 1], [$ana()['sessions'], $ana()['spots_taken']]);

        $this->postJson('/api/manager/enrolments', [
            'user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'leader', 'starts_on' => '2027-01-11',
        ])->assertCreated();
        $this->assertSame([1, 0], [$ana()['sessions'], $ana()['spots_taken']]);
    }

    public function test_the_school_always_keeps_an_active_manager(): void
    {
        $other = User::factory()->manager()->create();
        $this->actingAs($this->manager);
        // Deactivated by the other one while their own request was on its way.
        User::query()->whereKey($this->manager->id)->update(['active' => false]);
        $this->withoutMiddleware(EnsureActiveUser::class)
            ->putJson("/api/manager/managers/{$other->id}", ['active' => false])->assertUnprocessable()
            ->assertJsonPath('message', 'The school needs at least one active manager.');
        $this->assertTrue($other->fresh()?->active);
    }

    public function test_a_student_deactivated_meanwhile_is_not_enrolled(): void
    {
        $old = $this->ana->fresh();
        $this->ana->update(['active' => false]);
        $this->expectException(ValidationException::class);
        app(Enrolments::class)->enrol($old, $this->lindy, $this->term, ['role' => 'leader']);
    }

    public function test_the_same_holiday_is_added_once(): void
    {
        $holiday = ['name' => 'Fair', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-13'];
        $id = $this->actingAs($this->manager)->postJson('/api/manager/holidays', $holiday)->assertCreated()->json('id');
        $this->postJson('/api/manager/holidays', $holiday)->assertUnprocessable()
            ->assertJsonPath('errors.starts_on.0', 'There is already a holiday on exactly these dates: Fair.');
        // Its own name can change.
        $this->putJson("/api/manager/holidays/{$id}", ['name' => 'Town fair'] + $holiday)->assertOk();
    }

    public function test_what_was_saved_a_moment_ago_by_someone_else_is_a_normal_refusal(): void
    {
        // After this request looked, and before it saved.
        Room::creating(fn (Room $room) => $room->name === 'New' ? DB::table('rooms')->insert(['name' => 'New']) : null);
        $this->actingAs($this->manager)->postJson('/api/manager/rooms', ['name' => 'New', 'capacity' => 10])
            ->assertUnprocessable()->assertJsonPath('message', 'This is already there: someone may have just added it. Reload the page.');
    }

    public function test_the_same_reminder_sent_twice_is_one_email(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'mail.example.com']);
        Mail::fake();
        $this->enrol($this->ana, 'leader');
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        $remind = fn () => $this->actingAs($this->manager)->postJson('/api/manager/students/reminders', ['term_id' => $spring->id, 'ids' => [$this->ana->id]]);
        $remind()->assertJsonPath('sent', 1);
        $remind()->assertJsonPath('sent', 0)->assertJsonPath('skipped', 1);
        CarbonImmutable::setTestNow('2027-01-11 10:02:00');
        $remind()->assertJsonPath('sent', 1);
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
}
