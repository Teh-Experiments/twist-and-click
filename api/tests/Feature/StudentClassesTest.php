<?php

namespace Tests\Feature;

use App\Enums\CancelReason;
use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Setting;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\PastTimes;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;

/**
 * "My classes" of a student. Today is Wednesday 27 January 2027: Lindy hop,
 * on Tuesdays, has been held on the 5th, 12th, 19th and 26th, and four dates
 * are left in February.
 */
class StudentClassesTest extends CouplesTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->enrol($this->ana, 'follower');
        $this->absent('2027-01-12');
        $this->absent('2027-01-19', late: true);
        CarbonImmutable::setTestNow('2027-01-27 10:00:00');
    }

    private function on(string $date, ?DanceClass $class = null): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', ($class ?? $this->lindy)->id)->where('date', $date)->firstOrFail();
    }

    private function absent(string $date, bool $late = false): void
    {
        $session = $this->on($date);
        Absence::query()->create([
            'user_id' => $this->ana->id, 'class_session_id' => $session->id, 'late' => $late,
            'noticed_at' => $session->starts_at->subHours($late ? 1 : 24),
        ]);
    }

    /** The next term, with the same classes. */
    private function spring(): Term
    {
        $term = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();

        return $term;
    }

    public function test_the_list_has_each_class_with_its_next_date_and_how_it_goes(): void
    {
        $this->enrol($this->ben, 'leader');
        ClassCouple::query()->create(['dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'first_user_id' => $this->ana->id, 'second_user_id' => $this->ben->id]);
        $this->on('2027-02-09')->update(['status' => SessionStatus::Cancelled, 'cancel_reason' => CancelReason::Manual]);
        $this->absent('2027-02-16');

        $res = $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonCount(1, 'current')
            ->assertJsonCount(0, 'past')
            ->assertJsonPath('current.0.enrolment.class.discipline.name', 'Lindy hop')
            ->assertJsonPath('current.0.enrolment.partner.name', 'Ben')
            ->assertJsonPath('current.0.next.date', '2027-02-02')
            ->assertJsonPath('current.0.next.can_report', true)
            ->assertJsonPath('current.0.next.my_role', 'follower')
            ->assertJsonPath('current.0.next.partner', ['name' => 'Ben', 'coming' => true])
            ->assertJsonPath('current.0.stats', ['held' => 4, 'danced' => 2, 'attendance' => 0.5, 'minutes' => 120, 'notices' => 1, 'late' => 1, 'left' => 2])
            ->assertJsonPath('timezone', 'Europe/Madrid')
            ->assertJsonPath('absence_limit', null);
        $this->assertSame(
            ['danced', 'notice', 'late', 'danced', 'ahead', 'cancelled', 'away', 'ahead'],
            array_column($res->json('current.0.dates'), 'state'),
        );
    }

    public function test_a_pause_takes_dates_out_of_the_figures(): void
    {
        StudentPause::query()->create(['user_id' => $this->ana->id, 'starts_on' => '2027-01-25', 'ends_on' => '2027-02-07']);

        $res = $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonPath('current.0.stats.held', 3)
            ->assertJsonPath('current.0.next.paused', true)
            ->assertJsonPath('current.0.next.can_report', false);
        $states = array_column($res->json('current.0.dates'), 'state');
        $this->assertSame(['away', 'away'], array_slice($states, 3, 2));
        // What is left is what the dates show as ahead, there and on the class's page.
        $ahead = count(array_keys($states, 'ahead', true));
        $res->assertJsonPath('current.0.stats.left', $ahead);
        $this->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()->assertJsonPath('stats.left', $ahead);
    }

    public function test_a_class_they_still_take_has_its_earlier_terms_among_the_past_ones(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower', term: $spring);
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');

        $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonCount(1, 'current')
            ->assertJsonPath('current.0.enrolment.term.name', 'Spring')
            ->assertJsonCount(1, 'past')
            ->assertJsonPath('past.0.term.name', $this->term->name);
    }

    public function test_a_past_term_shows_the_class_as_it_was_from_its_last_weekly_date_alone(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower', term: $spring);
        // The last date of the winter was at another hour, on its own; since then the class is on Fridays.
        $this->on('2027-02-23')->update(['own_starts_at' => '18:00']);
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->lindy->update(['weekday' => 5, 'starts_at' => '20:30']);
        $read = 0;
        ClassSession::retrieved(function () use (&$read) {
            $read++;
        });

        $was = app(PastTimes::class)->of($this->lindy->refresh(), $this->term);

        $this->assertSame([2, '19:00'], [$was->weekday, substr($was->starts_at, 0, 5)]);
        // One date for each of the three classes, not the whole term.
        $this->assertSame(3, $read);
        $this->assertSame(5, app(PastTimes::class)->of($this->lindy, $spring)->weekday);
    }

    public function test_a_class_they_left_moves_to_the_past_ones(): void
    {
        $this->enrol($this->ana, 'follower', $this->balboa)->update(['ends_on' => '2027-01-15']);

        $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonCount(1, 'current')
            ->assertJsonCount(1, 'past')
            ->assertJsonPath('past.0.class.discipline.name', 'Balboa')
            ->assertJsonPath('past.0.term.name', $this->term->name)
            ->assertJsonPath('past.0.from', '2027-01-04')
            ->assertJsonPath('past.0.until', '2027-01-15')
            ->assertJsonPath('past.0.danced', 2);
        $this->getJson("/api/student/classes/{$this->balboa->id}")->assertOk()
            ->assertJsonPath('enrolment.ends_on', '2027-01-15')
            ->assertJsonPath('stats.left', 0)
            ->assertJsonCount(2, 'sessions');
    }

    public function test_a_change_of_role_is_still_one_class(): void
    {
        $this->ana->enrolments()->firstOrFail()->update(['ends_on' => '2027-02-01']);
        $this->enrol($this->ana, 'leader')->update(['starts_on' => '2027-02-02']);

        $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonCount(1, 'current')
            ->assertJsonPath('current.0.enrolment.role', 'follower')
            ->assertJsonPath('current.0.next.my_role', 'leader')
            ->assertJsonCount(8, 'current.0.dates');
    }

    public function test_one_class_date_by_date_with_every_term(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'leader', term: $spring);

        $res = $this->actingAs($this->ana)->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()
            ->assertJsonPath('enrolment.term.name', 'Winter')
            ->assertJsonPath('stats.danced', 2)
            ->assertJsonPath('all_time', ['since' => '2027-01-05', 'held' => 4, 'danced' => 2, 'attendance' => 0.5, 'minutes' => 120])
            ->assertJsonPath('terms.0', ['id' => $spring->id, 'name' => 'Spring', 'begun' => false, 'held' => 0, 'danced' => 0, 'attendance' => null, 'minutes' => 0])
            ->assertJsonPath('terms.1.name', 'Winter')->assertJsonPath('terms.1.begun', true)
            ->assertJsonPath('sessions.1.absence.late', false);
        $this->assertSame(['danced', 'notice', 'late', 'danced', null, null, null, null], array_column($res->json('sessions'), 'outcome'));

        $this->getJson("/api/student/classes/{$this->lindy->id}?term_id={$spring->id}")->assertOk()
            ->assertJsonPath('enrolment.role', 'leader')
            ->assertJsonPath('stats.held', 0)
            ->assertJsonPath('sessions.0.date', '2027-03-02');
        $this->getJson('/api/student/classes/overview')->assertJsonCount(2, 'current')
            ->assertJsonPath('current.1.enrolment.term.name', 'Spring');
    }

    public function test_the_absence_limit_shows_what_the_term_has_used(): void
    {
        Setting::query()->firstOrFail()->update(['max_absences_per_term' => 2]);

        $this->actingAs($this->ana)->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()
            ->assertJsonPath('absence_limit', ['max' => 2, 'used' => [$this->term->id => 2]])
            ->assertJsonPath('sessions.4.limit_reached', true)
            ->assertJsonPath('sessions.4.can_report', false);
    }

    public function test_a_term_has_begun_with_their_first_class_held_or_once_it_is_over(): void
    {
        $this->spring();
        $begun = fn (): array => array_column($this->actingAs($this->ana)->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()->json('terms'), 'begun');
        $this->assertSame([true], $begun());
        // The term runs, but hers starts later: every date so far was called off.
        ClassSession::query()->where('starts_at', '<', CarbonImmutable::now())->update(['status' => SessionStatus::Cancelled]);
        $this->assertSame([false], $begun());
        ClassSession::query()->update(['status' => SessionStatus::Cancelled]);
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->travelTo('2027-03-10 10:00:00');
        $this->assertSame([true], $begun());
    }

    public function test_only_their_own_classes_and_terms(): void
    {
        $spring = $this->spring();

        $this->actingAs($this->ana)->getJson("/api/student/classes/{$this->balboa->id}")->assertNotFound();
        $this->getJson("/api/student/classes/{$this->lindy->id}?term_id={$spring->id}")->assertNotFound();
        $this->getJson("/api/student/classes/{$this->lindy->id}?term_id=x")->assertUnprocessable();
        $this->actingAs($this->eva)->getJson("/api/student/classes/{$this->lindy->id}")->assertNotFound();
        $this->getJson('/api/student/classes/overview')->assertOk()->assertJsonCount(0, 'current');
        $this->actingAs($this->manager)->getJson('/api/student/classes/overview')->assertForbidden();
        $this->actingAs(User::factory()->create(['active' => false]))->getJson('/api/student/classes/overview')->assertUnauthorized();
    }

    public function test_a_class_with_no_date_left_has_no_next_one(): void
    {
        ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('date', '>', '2027-01-27')->update(['status' => SessionStatus::Cancelled]);
        $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonCount(1, 'current')->assertJsonPath('current.0.next', null);
    }
}
