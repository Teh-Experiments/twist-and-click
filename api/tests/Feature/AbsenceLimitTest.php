<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\Term;
use App\Support\Attendance\Absences;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** The most absences the school allows each student in a term. Ana dances Lindy hop on Tuesdays; today is Monday 11 January. */
class AbsenceLimitTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        $this->enrol($this->ana, 'follower');
    }

    private function report(string $date)
    {
        return $this->actingAs($this->ana)->postJson("/api/student/sessions/{$this->sessionOn($date)->id}/absence");
    }

    public function test_a_limit_of_one_absence_reads_well(): void
    {
        Setting::current()->update(['max_absences_per_term' => 1]);
        $this->report('2027-01-12')->assertCreated();
        $this->report('2027-01-19')->assertStatus(422)->assertJsonPath('message', 'You have used the one absence the school allows this term. Please contact the school.');
    }

    public function test_the_school_can_limit_absences_per_term(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'max_absences_per_term' => 2,
        ])->assertOk()->assertJsonPath('max_absences_per_term', 2);

        $this->report('2027-01-12')->assertCreated();
        $this->report('2027-01-19')->assertCreated();
        $this->report('2027-02-02')->assertStatus(422)->assertJsonPath('message', 'You have reached the school\'s limit of 2 absences this term. Please contact the school.');

        $this->getJson('/api/student/absences')->assertJsonPath('absence_limit', ['max' => 2, 'used' => 2, 'term_id' => $this->term->id, 'term' => 'Winter']);
        $this->getJson('/api/student/sessions?from=2027-01-11&to=2027-02-28')
            ->assertJsonPath('absence_limit.max', 2)
            ->assertJsonPath('absence_limit.used.'.$this->term->id, 2)
            ->assertJsonPath('data.0.limit_reached', false) // already reported
            ->assertJsonPath('data.2.date', '2027-01-26')
            ->assertJsonPath('data.2.limit_reached', true)
            ->assertJsonPath('data.2.can_report', false);

        // A manager can still record one.
        $this->actingAs($this->manager)
            ->postJson('/api/manager/sessions/'.$this->sessionOn('2027-02-02')->id.'/absences', ['user_id' => $this->ana->id])
            ->assertCreated();

        // Empty means no limit again.
        $this->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'max_absences_per_term' => null,
        ])->assertJsonPath('max_absences_per_term', null);
        $this->actingAs($this->ana)->getJson('/api/student/absences')->assertJsonPath('absence_limit', null);
    }

    public function test_two_notices_at_once_do_not_pass_the_limit(): void
    {
        Setting::current()->update(['max_absences_per_term' => 1]);
        $next = $this->sessionOn('2027-01-19');
        $this->someoneElseFirst('users', fn () => app(Absences::class)->report($this->ana, $next));

        $this->report('2027-01-12')->assertUnprocessable()->assertJsonPath('message', 'You have used the one absence the school allows this term. Please contact the school.');
    }
}
