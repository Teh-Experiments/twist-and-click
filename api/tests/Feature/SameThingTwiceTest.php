<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\StudentPause;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\OpenSpots;
use App\Support\Enrolment\Enrolments;
use App\Support\Enrolment\RoleChanges;
use App\Support\Partners\PartnerRequests;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SomeoneElseFirst;

/**
 * The same thing done twice at once (two taps, two managers, the student and
 * the school), or undone while someone else answers it: it happens once, and
 * people are told once, of what is true in the end.
 */
class SameThingTwiceTest extends CouplesTestCase
{
    use SomeoneElseFirst;

    public function test_a_spot_given_back_twice_at_once_is_given_back_once(): void
    {
        $fridays = DanceClass::query()->create(['weekday' => 5] + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'starts_at', 'duration_minutes']));
        app(SessionScheduler::class)->syncClass($fridays);
        $this->enrol($this->ana, 'leader', $fridays);
        $this->enrol($this->ben, 'follower');
        CarbonImmutable::setTestNow('2027-01-12 16:00:00');
        $claim = app(OpenSpots::class)->claim($this->ana, $this->sessionOn('2027-01-12'));
        $this->someoneElseFirst('spot_claims', fn () => app(NotComing::class)->giveBack($claim->fresh(), $this->manager));

        // The second manager finds it gone, so Ana is not told twice not to come.
        $this->actingAs($this->manager)->deleteJson("/api/manager/spots/{$claim->id}")->assertNotFound();
    }

    public function test_a_request_taken_back_as_the_partner_says_yes_tells_them(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $requests = app(PartnerRequests::class);
        $request = $requests->ask($this->ana, $this->lindy, $this->term, 'ben@example.com');
        $this->someoneElseFirst('partner_requests', fn () => $requests->answer($request->fresh(), $this->ben, true));

        $this->actingAs($this->ana)->deleteJson("/api/student/partner-requests/{$request->id}")->assertNoContent();

        // Ben said yes: he hears that it is off, though the news that he was asked never left.
        $this->assertDatabaseMissing('partner_requests', ['id' => $request->id]);
        $this->assertSame(['Ben: Ana no longer asks to be your partner in Lindy hop Beginners'], $this->mails());
    }

    public function test_a_class_closed_as_a_role_changes_keeps_nobody(): void
    {
        $read = $this->enrol($this->ana, 'leader');
        $this->someoneElseFirst('users', fn () => app(RoleChanges::class)->change($read->fresh(), 'follower'));

        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => true])->assertOk();

        // The enrolment the change of role started on the 12th goes too, not only the one read before.
        $this->assertCount(0, app(Enrolments::class)->running($this->lindy->refresh()));
    }

    public function test_a_student_who_leaves_as_the_term_is_renewed_is_not_signed_up_again(): void
    {
        $read = $this->enrol($this->ana, 'leader');
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();
        $this->someoneElseFirst('users', fn () => app(Enrolments::class)->remove($read->fresh()));

        $this->actingAs($this->manager)->postJson("/api/manager/terms/{$spring->id}/renew", ['from_term_id' => $this->term->id])
            ->assertOk()->assertJsonPath('created', 0);
    }

    public function test_a_pause_deleted_by_two_managers_at_once_is_deleted_once(): void
    {
        $pause = $this->ana->pauses()->create(['starts_on' => '2027-01-12', 'ends_on' => '2027-01-20', 'created_by' => $this->manager->id]);
        $this->someoneElseFirst('users', fn () => StudentPause::query()->whereKey($pause->id)->delete());

        // The second one finds it gone, and tells Ana's partners nothing from dates read before.
        $this->actingAs($this->manager)->deleteJson("/api/manager/pauses/{$pause->id}")->assertNotFound();
    }
}
