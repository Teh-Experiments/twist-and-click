<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Recoveries marked as used (by managers), when they expire, and the notices
 * that give none. Today is Monday 2027-01-04; Lola dances Lindy hop on
 * Tuesdays at 19:00 Madrid (18:00 UTC), the 5th, 12th, 19th and 26th.
 */
class RecoveriesTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $lola;

    private Term $winter;

    private DanceClass $lindy;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->lola = User::factory()->create(['name' => 'Lola']);

        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->lindy = $this->makeClass();
        app(SessionScheduler::class)->syncAll();
        Enrolment::query()->create(['user_id' => $this->lola->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->winter->id, 'role' => 'follower']);
    }

    private function report(string $date)
    {
        return $this->actingAs($this->lola)->postJson('/api/student/sessions/'.$this->sessionOn($date)->id.'/absence');
    }

    public function test_only_a_manager_marks_a_recovery_as_used_and_can_undo_it(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();
        $this->getJson('/api/student/absences')
            ->assertJsonPath('recoveries', 2)
            ->assertJsonPath('recoveries_earned', 2)
            ->assertJsonPath('recoveries_used', 0)
            ->assertJsonPath('recovery_days', null)
            ->assertJsonPath('available_recoveries.0.expires_on', null)
            ->assertJsonPath('available_recoveries.0.class', 'Lindy hop Beginners');

        // Students can no longer mark them themselves.
        $this->postJson('/api/student/recoveries', ['used_on' => '2027-01-08'])->assertNotFound();

        $this->actingAs($this->manager);
        $res = $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-08', 'note' => 'Thursday class'])
            ->assertCreated()
            ->assertJsonPath('recoveries', 1)
            ->assertJsonPath('recovery_uses.0.note', 'Thursday class');
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-09'])->assertCreated()->assertJsonPath('recoveries', 0);
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-10'])->assertStatus(422);
        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('recoveries_used', 2)->assertJsonPath('recovery_uses.1.note', 'Thursday class');

        $id = $res->json('recovery_uses.0.id');
        $this->actingAs($this->lola)->deleteJson("/api/student/recoveries/$id")->assertNotFound();
        $this->actingAs($this->manager)->deleteJson("/api/manager/recoveries/$id")->assertOk()->assertJsonPath('recoveries', 1);
    }

    public function test_recoveries_expire_after_the_days_the_school_sets(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'recovery_days' => 14,
        ])->assertOk()->assertJsonPath('recovery_days', 14);
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();

        $this->getJson('/api/student/absences')
            ->assertJsonPath('recovery_days', 14)
            ->assertJsonPath('available_recoveries.0.expires_on', '2027-01-19')
            ->assertJsonPath('available_recoveries.0.expires_soon', false)
            ->assertJsonPath('available_recoveries.1.expires_on', '2027-01-26');

        // A use on the 20th can only take the recovery from the 12th.
        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-20'])->assertCreated();

        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
        $this->actingAs($this->lola)->getJson('/api/student/absences')
            ->assertJsonPath('recoveries', 1)
            ->assertJsonPath('available_recoveries.0.date', '2027-01-05')
            ->assertJsonPath('available_recoveries.0.expires_soon', true);

        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->getJson('/api/student/absences')
            ->assertJsonPath('recoveries', 0)
            ->assertJsonPath('recoveries_expired', 1)
            ->assertJsonPath('available_recoveries', []);

        $this->actingAs($this->manager);
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-21'])->assertStatus(422);
        // Recorded late, but it was used on the 19th, while still valid.
        $this->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-19'])
            ->assertCreated()
            ->assertJsonPath('recoveries_expired', 0)
            ->assertJsonPath('recoveries_used', 2);

        // Turning the rule off brings nothing back that was used, and nothing is lost.
        $this->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'recovery_days' => null,
        ])->assertJsonPath('recovery_days', null);
        $this->getJson("/api/manager/students/{$this->lola->id}/absences")->assertJsonPath('recoveries', 0)->assertJsonPath('recoveries_expired', 0);
    }

    public function test_uses_recorded_before_the_rule_still_count(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => '2027-01-31'])->assertCreated();
        Setting::current()->update(['recovery_days' => 7]);
        $this->getJson("/api/manager/students/{$this->lola->id}/absences")
            ->assertJsonPath('recoveries', 0)
            ->assertJsonPath('recoveries_used', 1)
            ->assertJsonPath('recoveries_expired', 0);
    }

    private function useOn(string $day)
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->lola->id}/recoveries", ['used_on' => $day]);
    }

    public function test_a_use_recorded_late_cannot_take_the_recovery_of_one_already_recorded(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->useOn('2027-01-15')->assertCreated()->assertJsonPath('recoveries', 0);

        // The only one is taken, whatever the day of the new use.
        $this->useOn('2027-01-16')->assertStatus(422);
        $this->useOn('2027-01-14')->assertStatus(422);
        $this->assertSame(1, $this->lola->recoveryUses()->count());

        // With a second one there is room for it.
        $this->report('2027-01-12')->assertCreated();
        $this->useOn('2027-01-14')->assertCreated()->assertJsonPath('recoveries', 0);
    }

    public function test_a_late_use_does_not_leave_a_recorded_one_with_an_expired_recovery(): void
    {
        Setting::query()->first()->update(['recovery_days' => 7]);
        $this->report('2027-01-05')->assertCreated(); // until the 12th
        $this->report('2027-01-12')->assertCreated(); // until the 19th
        $this->useOn('2027-01-10')->assertCreated();
        $this->useOn('2027-01-12')->assertCreated();
        $this->useOn('2027-01-11')->assertStatus(422);
    }

    public function test_a_later_pause_takes_the_recoveries_and_the_allowance_of_its_dates(): void
    {
        Setting::query()->first()->update(['max_absences_per_term' => 3]);
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-12')->assertCreated();
        StudentPause::query()->create(['user_id' => $this->lola->id, 'starts_on' => '2027-01-10', 'ends_on' => '2027-01-20']);

        $this->getJson('/api/student/absences')->assertJsonPath('recoveries_earned', 1)->assertJsonPath('available_recoveries.0.date', '2027-01-05');
        $this->actingAs($this->manager)->getJson('/api/manager/students')->assertJsonPath('data.0.absences_count', 1);
        $this->assertSame(1, app(Absences::class)->countInTerm($this->lola, $this->winter->id));
    }

    public function test_notices_for_dates_after_leaving_the_class_do_not_count(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-19')->assertCreated();
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->actingAs($this->manager)->deleteJson('/api/manager/enrolments/'.Enrolment::query()->sole()->id)->assertSuccessful();

        $this->actingAs($this->lola)->getJson('/api/student/absences')->assertJsonPath('recoveries_earned', 1);
        $this->actingAs($this->manager)->getJson('/api/manager/students')->assertJsonPath('data.0.absences_count', 1);
        $this->assertSame(1, app(Absences::class)->countInTerm($this->lola, $this->winter->id));
    }

    public function test_the_list_of_notices_says_which_ones_a_pause_makes_not_count(): void
    {
        $this->report('2027-01-12')->assertCreated()->assertJsonMissingPath('data.paused');
        $this->report('2027-01-26')->assertCreated();
        StudentPause::query()->create(['user_id' => $this->lola->id, 'starts_on' => '2027-01-11', 'ends_on' => '2027-01-17']);

        foreach (['/api/student/absences' => $this->lola, "/api/manager/students/{$this->lola->id}/absences" => $this->manager] as $url => $who) {
            $rows = collect($this->actingAs($who)->getJson($url)->assertOk()->json('data'))->pluck('paused', 'session.date')->sortKeys()->all();
            $this->assertSame(['2027-01-12' => true, '2027-01-26' => false], $rows, $url);
        }
    }

    public function test_a_notice_for_a_class_the_student_has_left_is_in_neither_list(): void
    {
        $this->report('2027-01-05')->assertCreated();
        $this->report('2027-01-26')->assertCreated();
        CarbonImmutable::setTestNow('2027-01-07 10:00:00');
        Enrolment::query()->where('user_id', $this->lola->id)->delete();
        foreach (['/api/student/absences' => $this->lola, "/api/manager/students/{$this->lola->id}/absences" => $this->manager] as $url => $who) {
            $this->assertSame(['2027-01-05'], array_column(array_column($this->actingAs($who)->getJson($url)->json('data'), 'session'), 'date'), $url);
        }
    }
}
