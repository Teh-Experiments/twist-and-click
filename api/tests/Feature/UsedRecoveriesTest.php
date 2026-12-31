<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\Notice;
use App\Models\RecoveryUse;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Attendance\Recoveries;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/**
 * A recovery that has been used: the notice that gave it stays, and the day is
 * one of the school's. Today is Monday 11 January 2027; Ana dances Lindy hop
 * on Tuesdays, until 28 February.
 */
class UsedRecoveriesTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        $this->enrol($this->ana, 'follower');
    }

    private function notice(string $date): void
    {
        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$this->sessionOn($date)->id}/absence")->assertCreated();
    }

    private function use(string $date)
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/recoveries", ['used_on' => $date]);
    }

    private function takeBack(string $date)
    {
        return $this->actingAs($this->ana)->deleteJson("/api/student/sessions/{$this->sessionOn($date)->id}/absence");
    }

    /** @return list<bool> of each notice, the latest first */
    private function canWithdraw(): array
    {
        return array_column($this->actingAs($this->ana)->getJson('/api/student/absences')->assertOk()->json('data'), 'can_withdraw');
    }

    public function test_only_the_school_withdraws_a_notice_whose_recovery_is_used(): void
    {
        $this->notice('2027-01-19');
        $this->assertSame([true], $this->canWithdraw());
        $this->use('2027-01-14')->assertCreated();

        $this->assertSame([false], $this->canWithdraw());
        $this->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()
            ->assertJsonPath('sessions.2.date', '2027-01-19')->assertJsonPath('sessions.2.can_withdraw', false);
        $this->takeBack('2027-01-19')->assertStatus(422)
            ->assertJsonPath('message', "The school has already marked this notice's recovery as used, so only the school can withdraw it. If you can come after all, let them know.");
        $this->actingAs($this->manager)->getJson("/api/manager/students/{$this->ana->id}/absences")
            ->assertJsonPath('recoveries_earned', 1)->assertJsonPath('recoveries_used', 1);

        // The school is told what taking it away does, and decides.
        $url = '/api/manager/absences/'.$this->ana->absences()->sole()->id;
        $this->deleteJson($url)->assertStatus(409)->assertJsonPath('confirm_required', true)
            ->assertJsonPath('message', 'Ana has already used the recovery this notice gave. If you remove it, one used recovery is left with no notice behind it, and their next notice in time will make up for it.');
        $this->assertDatabaseCount('absences', 1);
        $this->deleteJson($url, ['confirm' => true])->assertNoContent();
        $this->assertDatabaseCount('absences', 0);
    }

    public function test_the_student_is_told_why_a_notice_stays_and_when_the_next_one_will(): void
    {
        $session = fn (string $date) => collect($this->actingAs($this->ana)->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()->json('sessions'))->firstWhere('date', $date);
        $this->notice('2027-01-19');
        $this->assertNull($session('2027-01-19')['absence']['kept_because']);
        $this->use('2027-01-14')->assertCreated();
        $this->assertSame('recovery', $session('2027-01-19')['absence']['kept_because']);
        $this->getJson('/api/student/absences')->assertJsonPath('data.0.kept_because', 'recovery');
        $this->assertFalse($session('2027-01-26')['recovery_owed']);

        // The class of the 19th is cancelled: the recovery used has no notice behind it, so the next one pays for it.
        $this->sessionOn('2027-01-19')->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->assertTrue($session('2027-01-26')['recovery_owed']);
        $this->notice('2027-01-26');
        $this->assertSame('recovery', $session('2027-01-26')['absence']['kept_because']);

        CarbonImmutable::setTestNow('2027-02-02 17:00:00');
        $this->notice('2027-02-02');
        $this->assertSame('deadline', $session('2027-02-02')['absence']['kept_because']);
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$this->sessionOn('2027-02-09')->id}/absences", ['user_id' => $this->ana->id])->assertCreated();
        $this->assertSame('school', $session('2027-02-09')['absence']['kept_because']);
    }

    public function test_the_school_is_asked_before_someone_comes_back_to_a_place_already_taken(): void
    {
        $this->enrol($this->ben, 'leader');
        $this->lindy->teachers()->attach($teacher = User::factory()->teacher()->create());
        $session = $this->sessionOn('2027-01-19');
        $id = $this->actingAs($teacher)->postJson("/api/teacher/sessions/{$session->id}/absences", ['user_id' => $this->ana->id])->assertCreated()->json('data.id');
        $claim = SpotClaim::query()->create(['user_id' => $this->eva->id, 'class_session_id' => $session->id, 'role' => 'follower', 'claimed_at' => now()]);

        $message = 'Someone else has already taken the spot Ana left. If you remove the notice, there will be one person too many in that role.';
        $this->deleteJson("/api/teacher/absences/{$id}")->assertStatus(409)->assertJsonPath('message', $message);
        $this->actingAs($this->manager)->deleteJson("/api/manager/absences/{$id}")->assertStatus(409)->assertJsonPath('message', $message);
        $claim->update(['released_at' => now()]);
        $this->actingAs($teacher)->deleteJson("/api/teacher/absences/{$id}")->assertNoContent();
    }

    public function test_the_school_is_asked_before_a_notice_that_cant_be_put_back_goes(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $note = fn () => $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$session->id}/absences", ['user_id' => $this->ana->id])->assertCreated()->json('data.id');
        $remove = fn (int $id, bool $sure = false) => $this->actingAs($this->manager)->deleteJson("/api/manager/absences/{$id}", $sure ? ['confirm' => true] : []);

        // Noted by mistake a moment ago: it can be noted again as it was.
        $remove($note())->assertNoContent();

        $id = $note();
        CarbonImmutable::setTestNow('2027-01-12 17:00:00');
        $remove($id)->assertStatus(409)
            ->assertJsonPath('message', 'Ana gave this notice in time. If you remove it they lose that recovery, and if you note it again it will count as late.');
        $remove($id, true)->assertNoContent();

        // Late now, and late if it is noted again.
        $id = $note();
        $session->update(['status' => SessionStatus::Cancelled]);
        $remove($id)->assertStatus(409)
            ->assertJsonPath('message', "The class is cancelled, so the notice from Ana can't be noted again. If you remove it and the class goes ahead after all, they will be expected in it.");
        $session->update(['status' => SessionStatus::Scheduled]);
        $remove($id)->assertNoContent();
    }

    public function test_a_notice_can_be_withdrawn_while_another_covers_the_use(): void
    {
        $this->notice('2027-01-19');
        $this->notice('2027-01-26');
        $this->use('2027-01-14')->assertCreated();

        $this->assertSame([true, true], $this->canWithdraw());
        $this->takeBack('2027-01-26')->assertNoContent();
        $this->takeBack('2027-01-19')->assertStatus(422);

        // The use undone, it is theirs to withdraw again.
        $this->actingAs($this->manager)->deleteJson('/api/manager/recoveries/'.RecoveryUse::query()->sole()->id)->assertOk();
        $this->takeBack('2027-01-19')->assertNoContent();
    }

    public function test_a_recovery_is_used_before_the_last_term_ends(): void
    {
        $this->notice('2027-01-19');
        $this->use('2099-12-31')->assertJsonValidationErrors(['used_on' => 'No later than 28 February 2027, when the last term ends.']);
        $this->use('2027-03-01')->assertStatus(422);
        Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        $this->use('2027-04-30')->assertCreated();
    }

    public function test_with_every_term_over_today_still_counts(): void
    {
        $this->notice('2027-01-19');
        $this->travelTo('2027-03-15 10:00:00');
        $this->use('2027-03-16')->assertStatus(422);
        $this->use('2027-03-15')->assertCreated();
    }

    public function test_a_recovery_that_a_cancelled_class_takes_away_is_explained_for_a_month(): void
    {
        $this->notice('2027-01-19');
        $this->notice('2027-01-26');
        $this->actingAs($this->manager)->postJson('/api/manager/holidays', ['name' => 'Fair', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19'])->assertSuccessful();
        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$this->sessionOn('2027-01-26')->id}", ['status' => 'cancelled'])->assertOk();
        $left = fn () => $this->actingAs($this->ana)->getJson('/api/student/absences')->assertOk()->assertJsonPath('recoveries', 0)->json('cancelled_recoveries');

        $this->assertSame([['2027-01-19', 'Lindy hop Beginners', 'Fair'], ['2027-01-26', 'Lindy hop Beginners', null]],
            array_map(fn (array $c) => [$c['date'], $c['class'], $c['holiday']], $left()));
        $this->travelTo('2027-02-20 10:00:00');
        $this->assertSame(['2027-01-26'], array_column($left(), 'date'));

        // Out of the class by then: it would have given nothing anyway.
        $this->ana->enrolments()->update(['ends_on' => '2027-01-20']);
        $this->assertSame([], $left());
    }

    public function test_the_last_recovery_is_used_once(): void
    {
        app(Absences::class)->report($this->ana, $this->sessionOn('2027-01-12'));
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $this->someoneElseFirst('users', fn () => app(Recoveries::class)->use($this->ana, '2027-01-14', null, $this->manager));

        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/recoveries", ['used_on' => '2027-01-14'])
            ->assertUnprocessable()->assertJsonPath('message', 'There are no recoveries left to use.');
    }
}
