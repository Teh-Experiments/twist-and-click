<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\SpotAlert;
use App\Support\Enrolment\Enrolments;
use App\Support\Enrolment\RoleChanges;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** Leaving a class: when it is deactivated, by mistake before any class, or for a day; and a class that stops having partners. */
class ClosedClassTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs($this->manager);
    }

    private function deactivate(bool $confirm = true)
    {
        return $this->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => $confirm]);
    }

    /** Another class at the same hour as Lindy hop. */
    private function replacement(): DanceClass
    {
        $class = DanceClass::query()->create($this->solo->only(['discipline_id', 'level_id', 'room_id', 'duration_minutes']) + ['weekday' => 2, 'starts_at' => '19:00']);
        app(SessionScheduler::class)->syncAll();

        return $class;
    }

    public function test_everybody_leaves_a_class_that_is_deactivated_once_the_manager_agrees(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        // Only in the class next term: nothing held, nothing left.
        $spring = $this->term->replicate()->fill(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30']);
        $spring->save();
        $this->enrol($this->ana, 'follower', term: $spring);

        $this->deactivate(confirm: false)->assertStatus(409)->assertJsonPath('impact.students', 2)
            ->assertJsonPath('message', "This change removes from the class: 7 dates, 2 enrolled students.\n\nIts students are not told: tell them yourself.");
        $this->assertSame(3, Enrolment::query()->whereNull('ends_on')->count());

        $this->deactivate()->assertOk();
        // They were in the class of the 5th.
        $this->assertSame(['2027-01-10', '2027-01-10'], Enrolment::query()->get()->map(fn (Enrolment $e) => $e->ends_on?->toDateString())->all());
        $this->assertSame(['Ana' => null, 'Ben' => null], $this->partners());

        // Active again, it starts empty, and nobody has to agree to anything.
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => true])->assertOk();
        $this->getJson('/api/manager/sessions/'.$this->sessionOn('2027-01-12')->id)->assertOk()->assertJsonPath('data.counts.enrolled.total', 0);
    }

    public function test_a_deactivated_class_stops_counting_in_the_expected_income(): void
    {
        $this->term->prices()->create(['price_unit' => 'month', 'price' => 100]);
        $this->enrol($this->ana, 'follower');
        $income = fn () => $this->getJson('/api/manager/stats/income?year=2027')->assertOk()->json('months.1.enrolled');
        $this->assertGreaterThan(0, $income());
        $this->deactivate()->assertOk();
        $this->assertEquals(0, $income());
    }

    public function test_its_students_can_join_the_class_that_replaces_it(): void
    {
        $this->enrol($this->ana, 'follower');
        // Deactivated before its students left it with that.
        $this->lindy->update(['active' => false]);
        $this->postJson('/api/manager/enrolments', ['user_id' => $this->ana->id, 'dance_class_id' => $this->replacement()->id, 'term_id' => $this->term->id])->assertCreated();
    }

    public function test_someone_added_by_mistake_leaves_no_trace_before_a_class_is_held(): void
    {
        $add = fn () => $this->postJson('/api/manager/enrolments', ['user_id' => $this->ana->id, 'dance_class_id' => $this->balboa->id, 'term_id' => $this->term->id, 'role' => 'follower'])->assertCreated()->json('data.id');
        // Balboa is on Thursdays: added on Monday, taken out on Wednesday.
        $id = $add();
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->deleteJson("/api/manager/enrolments/$id")->assertNoContent();
        $this->assertSame(0, Enrolment::query()->count());

        // The same for a student who is deactivated.
        $add();
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $this->putJson("/api/manager/students/{$this->ana->id}", ['active' => false])->assertOk();
        $this->assertSame(0, Enrolment::query()->count());
    }

    public function test_a_class_with_couples_or_requests_stays_in_a_discipline_with_partners(): void
    {
        $url = "/api/manager/classes/{$this->lindy->id}";
        $alone = $this->solo->only(['discipline_id', 'level_id']);
        $discipline = "/api/manager/disciplines/{$this->lindy->discipline_id}";
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $id = $this->link($this->ana, $this->ben);
        $this->putJson($url, $alone)->assertJsonValidationErrors(['discipline_id' => 'This class has couples or partner requests.']);
        $this->putJson($url, $this->balboa->only(['discipline_id', 'level_id']))->assertOk();
        $this->putJson($url, $this->lindy->only(['discipline_id', 'level_id']))->assertOk();
        $this->putJson($discipline, ['partnered' => false])->assertJsonValidationErrors('partnered');

        // They danced together, and were unlinked after tonight's class.
        CarbonImmutable::setTestNow('2027-01-12 21:00:00');
        $this->deleteJson("/api/manager/couples/$id")->assertNoContent();
        $this->assertSame(1, $this->lindy->sessions()->where('date', '2027-01-12')->count());
        $this->putJson($url, $alone)->assertOk();
        $this->putJson($url, $this->lindy->only(['discipline_id', 'level_id']))->assertOk();
        $this->putJson($discipline, ['partnered' => false])->assertOk();
    }

    public function test_a_partner_request_keeps_it_there_too(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->actingAs($this->ana)->postJson('/api/student/partner-requests', ['dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'email' => 'someone@example.com'])->assertSuccessful();
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", $this->solo->only(['discipline_id', 'level_id']))->assertJsonValidationErrors('discipline_id');
    }

    public function test_whoever_gives_back_a_spot_is_not_told_that_it_is_open(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        tap($this->lindy->replicate()->fill(['weekday' => 5]))->save();
        app(SessionScheduler::class)->syncAll();
        $fridays = DanceClass::query()->where('weekday', 5)->firstOrFail();
        $this->enrol($this->ana, 'leader', $fridays);
        $this->enrol($this->eva, 'leader', $fridays);
        $this->enrol($this->ben, 'follower');
        SpotAlert::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id]);
        CarbonImmutable::setTestNow('2027-01-12 15:00:00');
        $spot = '/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/spot';
        $this->actingAs($this->ana)->postJson($spot)->assertCreated();
        SpotAlert::query()->create(['user_id' => $this->eva->id, 'dance_class_id' => $this->lindy->id]);
        $this->deleteJson($spot)->assertNoContent();
        $this->app->terminate();
        $this->assertSame(['Eva'], OutboxMessage::query()->with('user')->where('kind', 'open_spot')->get()->pluck('user.name')->all());
    }

    public function test_a_class_closed_as_a_role_changes_keeps_nobody(): void
    {
        $read = $this->enrol($this->ana, 'leader');
        $this->someoneElseFirst('users', fn () => app(RoleChanges::class)->change($read->fresh(), 'follower'));

        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => true])->assertOk();

        // The enrolment the change of role started on the 12th goes too, not only the one read before.
        $this->assertCount(0, app(Enrolments::class)->running($this->lindy->refresh()));
    }
}
