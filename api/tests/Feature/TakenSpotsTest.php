<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\SpotClaim;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\OpenSpots;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/**
 * A place someone took in a class that is not theirs: when that class or their own
 * is put back on, at an hour they already have, or given back by two people at once.
 */
class TakenSpotsTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    private function lindyOnFridays(): DanceClass
    {
        $class = $this->makeClass(weekday: 5);
        app(SessionScheduler::class)->syncClass($class);

        return $class;
    }

    /** Another Lindy hop class at the same hour as the first one, in its own room. */
    private function sameHour(): DanceClass
    {
        $class = $this->makeClass(at: '19:30', room: 'Small');
        app(SessionScheduler::class)->syncClass($class);

        return $class;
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

    public function test_a_class_back_on_holds_its_people_before_the_first_gives_back_a_spot(): void
    {
        $other = $this->sameHour();
        [$mine, $theirs] = [$this->sessionOn('2027-01-19'), $this->sessionOn('2027-01-19', $other)];
        foreach (['leader' => $this->ana, 'follower' => $this->ben] as $role => $student) {
            $this->enrol($student, $role);
            SpotClaim::query()->create(['class_session_id' => $theirs->id, 'user_id' => $student->id, 'role' => $role, 'claimed_at' => now()]);
        }
        $mine->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->someoneElseFirst('users', fn () => $this->assertSame([2, 0], [SpotClaim::query()->active()->count(), Notice::query()->count()]));

        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$mine->id}", ['status' => 'scheduled', 'notify' => false])
            ->assertOk()->assertJsonPath('spots_freed', 2);
        $this->assertSame([0, 2], [SpotClaim::query()->active()->count(), Notice::query()->count()]);
    }

    public function test_a_spot_is_taken_only_once_spots_are_open(): void
    {
        // The notice deadline for tomorrow's class is still to come.
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->eva, 'follower', $this->balboa);
        $this->actingAs($this->eva)->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/spot')
            ->assertUnprocessable()->assertJsonPath('message', __('spots.none_open'));
    }

    public function test_a_student_does_not_take_two_spots_at_the_same_hour(): void
    {
        $other = $this->sameHour();
        $this->enrol($this->ana, 'leader', $this->balboa);
        $this->enrol($this->ana, 'leader', $this->lindyOnFridays());
        foreach ([$this->lindy, $other] as $class) {
            $this->enrol($this->ben, 'follower', $class);
        }
        [$one, $two] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-12', $other)];
        CarbonImmutable::setTestNow('2027-01-12 16:00:00');
        $this->someoneElseFirst('users', fn () => app(OpenSpots::class)->claim($this->ana, $two));

        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$one->id}/spot")
            ->assertUnprocessable()->assertJsonPath('message', 'You have another class at that time.');
    }

    public function test_a_spot_given_back_twice_at_once_is_given_back_once(): void
    {
        $this->enrol($this->ana, 'leader', $this->lindyOnFridays());
        $this->enrol($this->ben, 'follower');
        CarbonImmutable::setTestNow('2027-01-12 16:00:00');
        $claim = app(OpenSpots::class)->claim($this->ana, $this->sessionOn('2027-01-12'));
        $this->someoneElseFirst('spot_claims', fn () => app(NotComing::class)->giveBack($claim->fresh(), $this->manager));

        // The second manager finds it gone, so Ana is not told twice not to come.
        $this->actingAs($this->manager)->deleteJson("/api/manager/spots/{$claim->id}")->assertNotFound();
    }
}
