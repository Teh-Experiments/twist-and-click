<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\SpotClaim;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\Support\SmallSchoolTestCase;

/** Lindy hop moves to 21:00, where Ana, its student, holds a spot in another class: she can't be at both. */
class ClassAtAnotherHourTest extends SmallSchoolTestCase
{
    private DanceClass $late;

    protected function setUp(): void
    {
        parent::setUp();
        $this->late = DanceClass::query()->create([
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id,
            'room_id' => Room::query()->create(['name' => 'Small'])->id, 'weekday' => 2, 'starts_at' => '21:00', 'duration_minutes' => 60,
        ]);
        app(SessionScheduler::class)->syncClass($this->late);
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower', $this->late);
        $this->actingAs($this->manager);
    }

    private function cover(ClassSession $session, int $who): void
    {
        $this->postJson("/api/manager/sessions/{$session->id}/cover", ['user_id' => $who])->assertCreated();
    }

    private function coming(ClassSession $session): int
    {
        return $this->getJson("/api/manager/sessions/{$session->id}")->json('data.counts.coming.total');
    }

    /** @return array<string, mixed> */
    private function weekly(array $changes): array
    {
        return $changes + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']);
    }

    public function test_moving_one_date(): void
    {
        $theirs = $this->sessionOn('2027-01-12', $this->late);
        $mine = $this->sessionOn('2027-01-12');
        $this->cover($theirs, $this->ana->id);
        $this->putJson("/api/manager/sessions/{$mine->id}/times", ['starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id])
            ->assertOk()->assertJsonPath('spots_freed', 1);
        $this->assertSame([1, 1], [$this->coming($mine), $this->coming($theirs)]);
    }

    public function test_moving_the_weekly_class_or_taking_the_change_back(): void
    {
        $theirs = $this->sessionOn('2027-01-19', $this->late);
        $this->cover($theirs, $this->ana->id);
        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly(['starts_at' => '21:00']))
            ->assertOk()->assertJsonPath('spots_freed', 1);
        $this->assertSame([1, 1], [$this->coming($this->sessionOn('2027-01-19')), $this->coming($theirs)]);

        // At eight from February: free at nine then, until that change is taken back.
        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly(['starts_at' => '19:30', 'from' => '2027-02-01']))->assertOk()->assertJsonPath('spots_freed', 0);
        $this->cover($this->sessionOn('2027-02-02', $this->late), $this->ana->id);
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}/schedule-change?confirm=1")->assertOk()->assertJsonPath('spots_freed', 1);
        $this->assertSame(0, SpotClaim::query()->active()->count());
    }

    public function test_putting_back_a_class_that_was_not_active(): void
    {
        $this->lindy->update(['starts_at' => '21:00']);
        app(SessionScheduler::class)->syncClass($this->lindy);
        // Deactivated before its students left it with that.
        $this->lindy->update(['active' => false]);
        app(SessionScheduler::class)->syncClass($this->lindy);
        $theirs = $this->sessionOn('2027-01-12', $this->late);
        $this->cover($theirs, $this->ana->id);
        $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly(['active' => true]))->assertOk()->assertJsonPath('spots_freed', 1);
        $this->assertSame(1, $this->coming($theirs));
    }

    public function test_a_holiday_that_is_deleted_or_moved(): void
    {
        // One ends after midnight, when the other, of the next day, has begun.
        $this->lindy->update(['starts_at' => '23:30']);
        $this->late->update(['weekday' => 3, 'starts_at' => '00:00']);
        app(SessionScheduler::class)->syncClass($this->lindy);
        app(SessionScheduler::class)->syncClass($this->late);
        [$mine, $theirs] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-13', $this->late)];
        $fair = ['name' => 'Fair', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-12'];
        $later = ['name' => 'Fair', 'starts_on' => '2027-01-20', 'ends_on' => '2027-01-20'];
        foreach ([fn (int $id) => $this->deleteJson("/api/manager/holidays/{$id}"), fn (int $id) => $this->putJson("/api/manager/holidays/{$id}", $later)] as $end) {
            $id = $this->postJson('/api/manager/holidays', $fair)->assertCreated()->json('id');
            $this->cover($theirs, $this->ana->id);
            $end($id)->assertOk();
            $this->assertSame([1, 1], [$this->coming($mine), $this->coming($theirs)]);
        }
    }

    public function test_who_only_covers_there_and_has_a_class_at_the_new_hour_gives_it_back_and_is_not_told_to_come(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        Mail::fake();
        $mine = $this->sessionOn('2027-01-12');
        $this->cover($mine, $this->ben->id);
        $this->putJson("/api/manager/sessions/{$mine->id}/times", ['starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id, 'notify' => true])
            ->assertOk()->assertJsonPath('spots_freed', 0)->assertJsonPath('emails.sent', 1);
        $this->assertSame([], SpotClaim::query()->active()->pluck('user_id')->all());
        $this->assertSame([$this->ana->id], OutboxMessage::query()->where('kind', 'date_change')->pluck('user_id')->all());
        // He was coming, and nobody else will tell him.
        $lost = OutboxMessage::query()->where('kind', 'spot_freed')->sole();
        $this->assertSame([$this->ben->id, 'You no longer have a spot: Lindy hop Beginners, Tuesday 12 January, 21:00'], [$lost->user_id, $lost->subject]);
    }

    public function test_it_says_when_todays_class_stays_at_its_hour(): void
    {
        // Half past five in the afternoon.
        CarbonImmutable::setTestNow('2027-01-12 16:30:00');
        $save = fn (string $at, array $with = []) => $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly(['starts_at' => $at] + $with))->assertOk();
        $save('20:00')->assertJsonPath('today_at', null);
        $save('17:00')->assertJsonPath('today_at', '20:00');
        // The slip put right: today's class was left alone, so it does not follow.
        $save('19:30')->assertJsonPath('today_at', '20:00');
        $save('18:00', ['from' => '2027-01-20'])->assertJsonPath('today_at', null);
        $save('19:30', ['open_spots_blocked' => true, 'from' => null]);
    }
}
