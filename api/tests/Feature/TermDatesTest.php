<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\Setting;
use App\Models\Term;
use Carbon\CarbonImmutable;
use RuntimeException;
use Tests\Support\SmallSchoolTestCase;

/** Shortening or deleting a term, and deleting a class, say which students lose something first. */
class TermDatesTest extends SmallSchoolTestCase
{
    private function setDates(string $from, string $to, array $more = [])
    {
        return $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}", $more + [
            'name' => 'Winter', 'starts_on' => $from, 'ends_on' => $to, 'period' => 'monthly',
        ]);
    }

    private function enrolFrom(string $day): Enrolment
    {
        $enrolment = $this->enrol($this->eva, 'follower');
        $enrolment->update(['starts_on' => $day]);

        return $enrolment;
    }

    public function test_shortening_a_term_asks_before_taking_notices_and_students_with_it(): void
    {
        $this->enrol($this->ana, 'follower');
        Absence::query()->create(['user_id' => $this->ana->id, 'class_session_id' => $this->sessionOn('2027-02-02')->id, 'noticed_at' => now()]);
        $late = $this->enrolFrom('2027-02-20');

        $this->setDates('2027-01-04', '2027-01-31')
            ->assertStatus(409)
            ->assertJsonPath('confirm_required', true)
            ->assertJsonPath('impact', ['sessions' => 12, 'absences' => 1, 'spots' => 0, 'visitors' => 0, 'students' => 1, 'busy' => 0, 'changed' => 0]);
        $this->assertSame('2027-02-28', $this->term->refresh()->ends_on->toDateString());
        $this->assertSame(1, Absence::query()->count());

        $this->setDates('2027-01-04', '2027-01-31', ['confirm' => true])->assertOk();
        $this->assertSame(0, Absence::query()->count());
        $this->assertModelMissing($late);
        $this->assertFalse(ClassSession::query()->where('date', '>', '2027-01-31')->exists());
    }

    public function test_shortening_a_term_asks_about_the_dates_with_a_time_of_their_own(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/sessions/'.$this->sessionOn('2027-02-09')->id.'/times', [
            'starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id,
        ])->assertOk();
        $this->setDates('2027-01-04', '2027-01-31')->assertStatus(409)->assertJsonPath('impact.changed', 1)->assertJsonPath('message',
            'A date with its own time, room or teacher is removed: Lindy hop Beginners (Tuesday 9 February). If it comes back later, it will be as every week.');
        $this->assertSame('21:00', $this->sessionOn('2027-02-09')->own_starts_at);
        $this->setDates('2027-01-04', '2027-01-31', ['confirm' => true])->assertOk();
    }

    public function test_new_dates_that_take_nothing_from_anyone_are_saved_at_once(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->setDates('2027-01-04', '2027-01-31')->assertOk();
        $this->setDates('2027-01-04', '2027-02-28')->assertOk()->assertJsonPath('sessions_count', 24);
    }

    public function test_enrolments_and_couples_are_kept_inside_the_new_dates(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader')->update(['ends_on' => '2027-02-10']);
        $couple = ClassCouple::query()->findOrFail($this->link($this->ana, $this->ben));
        $this->assertSame('2027-02-10', $couple->ends_on->toDateString());

        $this->setDates('2027-01-04', '2027-01-31')->assertOk();
        $this->assertNull(Enrolment::query()->where('user_id', $this->ben->id)->sole()->ends_on);
        $this->assertNull($couple->refresh()->ends_on);
        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners());
    }

    public function test_an_enrolment_that_had_classes_is_history_even_outside_the_new_dates(): void
    {
        $over = $this->enrol($this->eva, 'follower');
        $over->update(['ends_on' => '2027-01-05']); // one class, on the 5th

        $this->setDates('2027-01-11', '2027-02-28')->assertOk();
        $this->assertSame('2027-01-05', $over->refresh()->ends_on->toDateString());
    }

    public function test_deleting_a_coming_term_or_class_asks_when_it_has_students(): void
    {
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-03-31', 'period' => 'monthly']);
        $enrolment = $this->enrol($this->ana, 'follower', $this->lindy, $spring);
        $this->actingAs($this->manager);

        $this->deleteJson("/api/manager/terms/{$spring->id}")->assertStatus(409)->assertJsonPath('impact.students', 1);
        $this->assertModelExists($enrolment);
        $this->deleteJson("/api/manager/terms/{$spring->id}?confirm=1")->assertNoContent();
        $this->assertModelMissing($spring);

        ClassSession::query()->where('starts_at', '<=', CarbonImmutable::now())->delete();
        $this->enrol($this->ana, 'follower');
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}")->assertStatus(409)->assertJsonPath('impact.students', 1);
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}?confirm=1")->assertNoContent();
        // Nobody is in this one.
        $this->deleteJson("/api/manager/classes/{$this->balboa->id}")->assertNoContent();
    }

    public function test_a_term_cannot_last_more_than_a_year(): void
    {
        $this->setDates('2027-01-04', '2072-02-28')->assertStatus(422)->assertJsonPath('errors.ends_on.0', 'A term can last a year at most. Check the year of its dates.');
        $this->postJson('/api/manager/terms', ['name' => 'Long', 'starts_on' => '2028-01-01', 'ends_on' => '2029-01-02', 'period' => 'monthly'])->assertJsonValidationErrors('ends_on');
        $this->setDates('2027-01-04', '2028-01-04')->assertOk();

        // One from before the limit can still change its name.
        $this->term->refresh()->update(['ends_on' => '2030-01-01']);
        $this->setDates('2027-01-04', '2030-01-01')->assertOk();
    }

    public function test_dates_that_could_not_be_rebuilt_leave_the_time_zone_and_the_holiday_as_they_were(): void
    {
        ClassSession::saving(fn () => throw new RuntimeException('The hosting stopped it.'));
        try {
            $this->actingAs($this->manager)->putJson('/api/manager/settings', ['timezone' => 'America/Bogota'])->assertStatus(500);
            $this->postJson('/api/manager/holidays', ['name' => 'Fair', 'starts_on' => '2027-02-02', 'ends_on' => '2027-02-02'])->assertStatus(500);
        } finally {
            ClassSession::flushEventListeners();
        }
        $this->assertSame('Europe/Madrid', Setting::query()->sole()->timezone);
        $this->assertSame(0, Holiday::query()->count());
    }

    public function test_settings_change_only_what_is_sent(): void
    {
        Setting::query()->sole()->update(['max_absences_per_term' => 3]);
        $this->actingAs($this->manager)->putJson('/api/manager/settings', ['theme_lock' => 'dark'])->assertOk()
            ->assertJsonPath('school_name', 'Swing')->assertJsonPath('max_absences_per_term', 3)->assertJsonPath('theme_lock', 'dark');
        $this->putJson('/api/manager/settings', ['school_name' => ''])->assertJsonValidationErrors('school_name');
    }
}
