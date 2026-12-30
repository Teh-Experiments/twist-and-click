<?php

namespace Tests\Feature;

use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\User;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;

/** Whoever loses their partner, or gets a no from one they asked, hears of it. */
class PartnerLeavesTest extends SmallSchoolTestCase
{
    private const LEFT = 'Ben: Ana is no longer in Lindy hop Beginners';

    private Enrolment $anas;

    protected function setUp(): void
    {
        parent::setUp();
        $this->anas = $this->enrol($this->ana, 'follower');
    }

    private function pair(): void
    {
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
    }

    private function ask(): int
    {
        return $this->actingAs($this->ana)->postJson('/api/student/partner-requests', [
            'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'email' => 'ben@example.com',
        ])->assertCreated()->json('data.id');
    }

    private function answer(int $id, bool $yes): void
    {
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => $yes])->assertOk();
    }

    private function deactivate(User $student): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/students/{$student->id}", ['name' => $student->name, 'email' => $student->email, 'active' => false])->assertOk();
    }

    public function test_the_partner_hears_when_the_other_is_taken_out_moved_or_leaves_the_school(): void
    {
        $this->pair();
        $this->actingAs($this->manager)->deleteJson("/api/manager/enrolments/{$this->anas->id}")->assertSuccessful();
        $this->assertSame([self::LEFT], $this->mails());
        $this->assertSame(['Ben' => null], array_filter($this->partners(), fn ($name) => $name !== 'Ana', ARRAY_FILTER_USE_KEY));

        $eva = $this->enrol($this->eva, 'follower');
        $this->link($this->eva, $this->ben);
        $this->actingAs($this->manager)->postJson("/api/manager/enrolments/{$eva->id}/move", ['dance_class_id' => $this->balboa->id, 'role' => 'follower'])->assertCreated();
        $this->assertSame('Ben: Eva is no longer in Lindy hop Beginners', $this->mails()[1]);

        $mia = User::factory()->create(['name' => 'Mia']);
        $this->enrol($mia, 'follower');
        $this->link($mia, $this->ben);
        $this->deactivate($mia);
        $this->assertSame('Ben: Mia is no longer in Lindy hop Beginners', $this->mails()[2]);
    }

    public function test_once_for_all_the_terms_and_not_when_both_leave(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();
        $this->pair();
        $this->enrol($this->ana, 'follower', term: $spring);
        $this->enrol($this->ben, 'leader', term: $spring);
        app(Couples::class)->copy($this->term->id, $spring);
        $this->actingAs($this->manager)->postJson("/api/manager/enrolments/{$this->anas->id}/move", ['dance_class_id' => $this->balboa->id, 'role' => 'follower', 'later_terms' => true])->assertCreated();
        $this->assertSame([self::LEFT], $this->mails());

        $eva = $this->enrol($this->eva, 'follower');
        $this->link($this->eva, $this->ben);
        $this->actingAs($this->manager)->deleteJson("/api/manager/enrolments/{$eva->id}", ['with_partner' => true])->assertSuccessful();
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => true]
            + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']))->assertOk();
        $this->assertCount(1, $this->mails());
    }

    public function test_whoever_asked_hears_of_a_no_and_of_a_yes_that_becomes_one(): void
    {
        $id = $this->ask();
        $this->answer($id, false);
        // As they typed it: the school never says whose an address is.
        $this->assertSame("Ana: You won't have ben@example.com as your partner: Lindy hop Beginners", $this->mails()[1]);

        PartnerRequest::query()->delete();
        $id = $this->ask();
        $this->answer($id, true);
        $this->answer($id, false);
        $this->assertSame("Ana: You won't have Ben as your partner: Lindy hop Beginners", collect($this->mails())->last());
    }

    public function test_a_request_goes_with_whoever_asked(): void
    {
        $this->answer($this->ask(), true);
        $this->actingAs($this->manager)->deleteJson("/api/manager/enrolments/{$this->anas->id}")->assertSuccessful();
        $this->assertSame(0, PartnerRequest::query()->count());
        $this->assertSame('Ben: Ana no longer asks to be your partner in Lindy hop Beginners', collect($this->mails())->last());
    }

    public function test_a_request_somebody_agreed_to_ends_when_they_leave_the_school(): void
    {
        $id = $this->ask();
        $this->answer($id, true);
        $this->deactivate($this->ben);
        $this->assertSame('rejected', PartnerRequest::query()->findOrFail($id)->status->value);
        $this->assertSame('Ana: The school has not approved the pair with Ben: Lindy hop Beginners', collect($this->mails())->last());
        $this->actingAs($this->manager)->getJson('/api/manager/partner-requests')->assertJsonPath('data', []);
    }

    public function test_the_school_asks_before_a_class_danced_alone_gets_partners(): void
    {
        $this->enrol($this->ben, null, $this->solo);
        $this->enrol($this->eva, null, $this->solo);
        $change = ['discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id] + $this->solo->only(['room_id', 'weekday', 'starts_at', 'duration_minutes']);
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->solo->id}", $change)->assertConflict()
            ->assertJsonPath('confirm_required', true)->assertJsonPath('message', trans_choice('school.class_without_roles', 2));
        $this->putJson("/api/manager/classes/{$this->solo->id}", $change + ['confirm' => true])->assertOk();
    }

    public function test_requests_go_with_a_class_that_is_no_longer_given(): void
    {
        $this->ask();
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => true]
            + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']))->assertOk();
        $this->assertSame(0, PartnerRequest::query()->count());
        $this->actingAs($this->ben)->getJson('/api/student/partner-requests')->assertJsonPath('received', []);
    }

    public function test_deleting_the_time_before_a_change_of_role_is_not_leaving(): void
    {
        $this->pair();
        $id = PartnerRequest::query()->create(['user_id' => $this->ana->id, 'partner_email' => 'eva@example.com', 'partner_id' => $this->eva->id,
            'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'status' => 'pending'])->id;
        $before = Enrolment::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'leader', 'ends_on' => '2027-01-08']);
        $this->anas->update(['starts_on' => '2027-01-09']);
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $this->actingAs($this->manager)->deleteJson("/api/manager/enrolments/{$before->id}?confirm=1")->assertSuccessful();
        $this->assertModelMissing($before);
        $this->assertSame([], $this->mails());
        $this->assertModelExists(PartnerRequest::query()->findOrFail($id));
    }

    public function test_nobody_hears_of_requests_for_a_term_that_is_over(): void
    {
        $id = $this->ask();
        $this->answer($id, true);
        CarbonImmutable::setTestNow($this->term->ends_on->addMonth()->setTime(10, 0));
        $told = count($this->mails());
        $this->deactivate($this->ben);
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => true]
            + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']))->assertOk();
        $this->assertCount($told, $this->mails());
        $this->assertSame('accepted', PartnerRequest::query()->findOrFail($id)->status->value);
    }

    public function test_the_school_asks_before_a_whole_style_gets_partners(): void
    {
        $this->enrol($this->ben, null, $this->solo);
        $url = "/api/manager/disciplines/{$this->solo->discipline_id}";
        $this->actingAs($this->manager)->putJson($url, ['name' => 'Solo'])->assertOk();
        $this->putJson($url, ['partnered' => true])->assertConflict()->assertJsonPath('confirm_required', true)
            ->assertJsonPath('message', trans_choice('school.class_without_roles', 1))->assertJsonPath('impact.students', 1);
        $this->assertFalse($this->solo->discipline->fresh()?->partnered);
        $this->putJson($url, ['partnered' => true, 'confirm' => true])->assertOk()->assertJsonPath('partnered', true);
        // Nothing to ask when it already has them.
        $this->putJson($url, ['partnered' => true])->assertOk();
    }
}
