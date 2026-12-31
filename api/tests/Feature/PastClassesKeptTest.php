<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Room;
use App\Models\SpotClaim;
use App\Support\Enrolment\RoleChanges;
use App\Support\Progress\StudentHistory;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/**
 * What was danced stays danced: a second click, a page opened a while ago or
 * two managers at once change nothing that already happened, and nobody is
 * counted twice in a class.
 */
class PastClassesKeptTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    /** @return list<array{0: ?string, 1: ?string, 2: ?string}> role, first and last day of each enrolment in the class */
    private function rows(int $user): array
    {
        return Enrolment::query()->where('user_id', $user)->get()
            ->sortBy(fn (Enrolment $e) => $e->starts_on?->toDateString() ?? '')->values()
            ->map(fn (Enrolment $e) => [$e->role?->value, $e->starts_on?->toDateString(), $e->ends_on?->toDateString()])->all();
    }

    /** @return array{coming: int, students: list<string>, covering: list<string>} */
    private function list(ClassSession $session): array
    {
        $data = $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$session->id}")->assertOk()->json('data');

        return [
            'coming' => $data['counts']['coming']['total'],
            'students' => array_column($data['students'], 'name'),
            'covering' => array_column($data['covering'], 'name'),
        ];
    }

    public function test_a_second_click_the_same_evening_does_not_delete_the_past_classes(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $this->actingAs($this->manager)->deleteJson("/api/manager/enrolments/{$enrolment->id}")->assertOk();
        $this->deleteJson("/api/manager/enrolments/{$enrolment->id}")->assertStatus(409)->assertJsonPath('confirm_required', true);

        $this->assertSame([['leader', null, '2027-01-19']], $this->rows($this->ana->id));
        $this->assertCount(3, StudentHistory::of($this->ana)->classes());
    }

    public function test_an_enrolment_of_a_past_term_is_deleted_only_when_sure(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->actingAs($this->manager)->deleteJson("/api/manager/enrolments/{$enrolment->id}")->assertStatus(409);
        $this->assertCount(1, $this->rows($this->ana->id));

        $this->deleteJson("/api/manager/enrolments/{$enrolment->id}?confirm=1")->assertNoContent();
        $this->assertSame([], $this->rows($this->ana->id));
    }

    public function test_a_role_changed_again_from_an_old_page_leaves_what_was_danced(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        $this->actingAs($this->manager)->putJson("/api/manager/enrolments/{$enrolment->id}", ['role' => 'follower'])->assertOk();
        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['role' => 'both'])->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->assertSame([['leader', null, '2027-01-10'], ['follower', '2027-01-11', null]], $this->rows($this->ana->id));

        // Once the term is over it is a correction of its records.
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['role' => 'both'])->assertOk();
        $this->assertSame('both', $this->rows($this->ana->id)[0][0]);
    }

    public function test_two_role_changes_at_once_leave_one_enrolment_from_the_next_date(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        $this->actingAs($this->manager);
        $this->someoneElseFirst('users', fn () => app(RoleChanges::class)->change(Enrolment::query()->findOrFail($enrolment->id), 'follower'));
        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['role' => 'follower'])->assertOk()->assertJsonPath('data.starts_on', '2027-01-11');

        $this->assertSame([['leader', null, '2027-01-10'], ['follower', '2027-01-11', null]], $this->rows($this->ana->id));
        $this->assertSame(1, $this->list($this->sessionOn('2027-01-12'))['coming']);
    }

    public function test_whoever_took_a_spot_and_joins_the_class_is_counted_once(): void
    {
        $this->enrol($this->ben, 'follower');
        $this->enrol($this->eva, 'follower');
        $session = $this->sessionOn('2027-01-12');
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$session->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $this->postJson('/api/manager/enrolments', [
            'user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'leader',
        ])->assertCreated();

        $this->assertNotNull(SpotClaim::query()->sole()->released_at);
        $this->assertSame(['coming' => 3, 'students' => ['Ana', 'Ben', 'Eva'], 'covering' => []], $this->sorted($this->list($session)));

        // A claim left from before this rule is counted once too.
        SpotClaim::query()->update(['released_at' => null]);
        $this->assertSame(3, $this->list($session)['coming']);
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->assertCount(1, StudentHistory::of($this->ana)->danced());
    }

    /**
     * @param  array{coming: int, students: list<string>, covering: list<string>}  $list
     * @return array{coming: int, students: list<string>, covering: list<string>}
     */
    private function sorted(array $list): array
    {
        sort($list['students']);

        return $list;
    }

    public function test_an_enrolment_that_starts_earlier_gives_back_the_spot_taken_there(): void
    {
        $this->enrol($this->ben, 'follower');
        $session = $this->sessionOn('2027-01-12');
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$session->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        $enrolment = $this->enrol($this->ana, 'leader');
        $enrolment->update(['starts_on' => '2027-01-18']);
        $this->assertSame(['Ana'], $this->list($session)['covering']);

        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['starts_on' => '2027-01-11'])->assertOk();
        $this->assertNotNull(SpotClaim::query()->sole()->released_at);
    }

    public function test_a_pause_gives_back_the_spots_taken_on_its_dates(): void
    {
        $this->enrol($this->ben, 'follower');
        [$inside, $after] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-26')];
        foreach ([$inside, $after] as $session) {
            $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$session->id}/cover", ['user_id' => $this->ana->id])->assertCreated();
        }
        $id = $this->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-01-11', 'ends_on' => '2027-01-17'])->assertCreated()->json('data.id');
        $this->assertSame([], $this->list($inside)['covering']);
        $this->assertSame(['Ana'], $this->list($after)['covering']);

        // Longer: with no last day it reaches the other one.
        $this->putJson("/api/manager/pauses/{$id}", ['starts_on' => '2027-01-11', 'ends_on' => null])->assertOk();
        $this->assertSame([], $this->list($after)['covering']);
        $this->assertSame($this->manager->id, SpotClaim::query()->firstOrFail()->released_by);
    }

    public function test_a_class_added_after_its_time_has_no_date_today(): void
    {
        // Monday, 21:00 in Madrid.
        CarbonImmutable::setTestNow('2027-01-11 20:00:00');
        $class = fn (string $at) => DanceClass::query()->create([
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id,
            'room_id' => Room::query()->create(['name' => $at])->id, 'weekday' => 1, 'starts_at' => $at, 'duration_minutes' => 60,
        ]);
        [$gone, $coming] = [$class('19:00'), $class('21:30')];
        app(SessionScheduler::class)->syncAll();
        $first = fn (DanceClass $c) => ClassSession::query()->where('dance_class_id', $c->id)->orderBy('date')->firstOrFail()->date->toDateString();

        $this->assertSame('2027-01-18', $first($gone));
        $this->assertSame('2027-01-11', $first($coming));
    }

    public function test_a_couple_follows_an_end_date_put_back(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $this->link($this->ana, $this->ben);
        $change = fn (array $dates) => $this->putJson("/api/manager/enrolments/{$enrolment->id}", $dates)->assertOk();
        $change(['ends_on' => '2027-01-31']);
        $change(['ends_on' => null]);
        CarbonImmutable::setTestNow('2027-02-01 10:00:00');
        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners());

        // The same at the start.
        CarbonImmutable::setTestNow('2027-01-11 10:00:00');
        $change(['starts_on' => '2027-02-08']);
        $change(['starts_on' => '2027-01-18']);
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->assertDatabaseHas('class_couples', ['starts_on' => '2027-01-18', 'ends_on' => null]);
    }

    public function test_a_couple_that_follows_a_date_stops_at_the_next_partner(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $this->link($this->ana, $this->ben);
        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['ends_on' => '2027-01-31'])->assertOk();
        CarbonImmutable::setTestNow('2027-02-01 10:00:00');
        $this->enrol($this->eva, 'leader');
        $this->link($this->eva, $this->ben);

        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['ends_on' => null])->assertOk();
        $this->assertDatabaseHas('class_couples', ['first_user_id' => $this->ana->id, 'ends_on' => '2027-01-31']);
        $this->assertSame(['Ana' => null, 'Ben' => 'Eva', 'Eva' => 'Ben'], $this->partners());
    }

    public function test_unlinking_or_swapping_twice_at_once_happens_once(): void
    {
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $couple = $this->link($this->ana, $this->ben);
        $this->postJson("/api/manager/couples/{$couple}/swap-roles")->assertNoContent();
        $this->assertSame([['leader', null, '2027-01-10'], ['follower', '2027-01-11', null]], $this->rows($this->ana->id));
        $this->assertSame([['follower', null, '2027-01-10'], ['leader', '2027-01-11', null]], $this->rows($this->ben->id));

        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->deleteJson("/api/manager/couples/{$couple}")->assertNoContent();
        $this->deleteJson("/api/manager/couples/{$couple}")->assertNoContent();
        $this->assertDatabaseHas('class_couples', ['id' => $couple, 'ends_on' => '2027-01-12']);
    }

    public function test_a_role_changed_in_the_evening_counts_the_student_once(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $this->actingAs($this->manager)->putJson("/api/manager/enrolments/{$enrolment->id}", ['role' => 'follower'])->assertOk();

        $counts = collect($this->getJson("/api/manager/terms/{$this->term->id}/enrolments")->assertOk()->json('classes'))->firstWhere('id', $this->lindy->id)['counts'];
        $this->assertSame(['leader' => 0, 'follower' => 1, 'both' => 0, 'total' => 1], $counts);
        $this->assertSame(1, collect($this->getJson('/api/manager/students')->json('data'))->firstWhere('id', $this->ana->id)['enrolments_count']);
    }

    public function test_whoever_left_the_school_is_not_put_back_in_a_class(): void
    {
        $enrolment = $this->enrol($this->ana, 'leader');
        $enrolment->update(['ends_on' => '2027-01-19']);
        $this->ana->update(['active' => false]);
        $session = $this->sessionOn('2027-01-12');
        $this->actingAs($this->manager)->putJson("/api/manager/enrolments/{$enrolment->id}", ['ends_on' => null])->assertJsonValidationErrors('user_id');
        $this->putJson("/api/manager/enrolments/{$enrolment->id}", ['ends_on' => '2027-01-12'])->assertOk();
        $this->postJson("/api/manager/sessions/{$session->id}/absences", ['user_id' => $this->ana->id])->assertUnprocessable()
            ->assertJsonPath('message', __('students.inactive'));
        $this->putJson("/api/manager/term-change/{$this->term->id}/students/{$this->ana->id}", ['going_on' => true])->assertUnprocessable();
    }

    public function test_two_pauses_saved_at_once_never_share_a_date(): void
    {
        $this->actingAs($this->manager);
        $this->someoneElseFirst('users', fn () => $this->ana->pauses()->create(['starts_on' => '2027-01-18', 'ends_on' => '2027-01-24']));
        $this->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-01-20', 'ends_on' => '2027-01-31'])
            ->assertUnprocessable()->assertJsonPath('message', __('students.pause_overlaps'));
    }

    public function test_a_slip_in_the_year_of_a_term_or_a_recovery_is_refused(): void
    {
        $this->actingAs($this->manager);
        foreach (['0001', '9999'] as $year) {
            $this->postJson('/api/manager/terms', ['name' => 'Slip', 'starts_on' => "$year-01-01", 'ends_on' => "$year-02-01", 'period' => 'monthly'])->assertJsonValidationErrors('starts_on');
            $this->postJson("/api/manager/students/{$this->ana->id}/recoveries", ['used_on' => "$year-01-01"])->assertJsonValidationErrors('used_on');
        }
    }
}
