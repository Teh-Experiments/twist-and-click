<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\Challenge;
use App\Models\ClassCouple;
use App\Models\Enrolment;
use App\Models\Event;
use App\Models\Holiday;
use App\Models\Room;
use App\Models\SessionRecap;
use App\Models\Setting;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use Tests\Support\SmallSchoolTestCase;

/**
 * The first and the last day of anything with dates are part of it. Lindy hop is on 5, 12, 19 and 26
 * January and 2, 9, 16 and 23 February; the term ends on Sunday the 28th.
 */
class FirstAndLastDaysTest extends SmallSchoolTestCase
{
    /** In Lindy hop from the 12th to the 19th, both included. */
    private function twoWeeks(User $student): Enrolment
    {
        return tap($this->enrol($student, 'follower'))->update(['starts_on' => '2027-01-12', 'ends_on' => '2027-01-19']);
    }

    private function today(string $day, string $time = '10:00:00'): void
    {
        CarbonImmutable::setTestNow("$day $time");
        app(SessionScheduler::class)->syncAll();
    }

    public function test_an_enrolment_counts_on_its_first_and_last_day(): void
    {
        $enrolment = $this->twoWeeks($this->ana);
        $covered = fn (string $day) => [$enrolment->covers($day), Enrolment::query()->covering($day)->exists()];
        $this->assertSame([[false, false], [true, true], [true, true], [false, false]],
            array_map($covered, ['2027-01-11', '2027-01-12', '2027-01-19', '2027-01-20']));
        $shares = fn (string $from, string $to) => $enrolment->overlaps(CarbonImmutable::parse($from), CarbonImmutable::parse($to));
        $this->assertSame([false, true, true, false], [
            $shares('2027-01-05', '2027-01-11'), $shares('2027-01-05', '2027-01-12'), $shares('2027-01-19', '2027-01-26'), $shares('2027-01-20', '2027-01-26'),
        ]);
        $left = fn (string $day) => Enrolment::query()->notEndedBy($day)->exists();
        $this->assertSame([true, false], [$left('2027-01-19'), $left('2027-01-20')]);

        $this->actingAs($this->ana);
        $this->assertSame(['2027-01-12', '2027-01-19'],
            $this->getJson('/api/student/sessions?from=2027-01-04&to=2027-02-28')->assertOk()->json('data.*.date'));
        $this->ana->forceFill(['calendar_token' => hash('sha256', $token = Str::random(40))])->save();
        preg_match_all('/DTSTART:(\d+)/', $this->get("/api/calendar/$token.ics")->assertOk()->getContent(), $starts);
        $this->assertSame(['20270112', '20270119'], $starts[1]);

        $this->today('2027-01-19');
        $this->getJson('/api/student/classes/overview')->assertOk()->assertJsonCount(1, 'current');
        $this->today('2027-01-20');
        $this->getJson('/api/student/classes/overview')->assertOk()->assertJsonCount(0, 'current');
    }

    public function test_a_change_of_time_reaches_whoever_is_in_the_class_that_day(): void
    {
        $this->twoWeeks($this->ana);
        $reach = fn (string $from) => $this->actingAs($this->manager)
            ->getJson("/api/manager/classes/{$this->lindy->id}/reach?from=$from")->assertOk()->json('students');
        $this->assertSame([1, 0], [$reach('2027-01-19'), $reach('2027-01-20')]);

        $this->lindy->scheduleChange()->create(['from_date' => '2027-01-19', 'weekday' => 2, 'starts_at' => '20:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id]);
        $start = fn (string $day) => $this->lindy->fresh()->timesOn(CarbonImmutable::parse($day))->starts_at;
        $this->assertSame(['19:00', '20:00'], [$start('2027-01-18'), $start('2027-01-19')]);
    }

    public function test_a_couple_is_one_on_its_last_day(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $id = $this->link($this->ana, $this->ben);
        ClassCouple::query()->whereKey($id)->update(['ends_on' => '2027-01-19']);
        $this->today('2027-01-19');
        $this->assertSame('Ben', $this->partners()['Ana']);
        $this->today('2027-01-20');
        $this->assertNull($this->partners()['Ana']);
    }

    public function test_notices_count_from_the_first_to_the_last_day_and_never_on_a_pause(): void
    {
        $this->twoWeeks($this->ana);
        foreach (['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'] as $day) {
            $this->ana->absences()->create(['class_session_id' => $this->sessionOn($day)->id, 'late' => false, 'noticed_at' => now()]);
        }
        $counting = fn () => Absence::query()->counting()->with('session')->get()->map(fn (Absence $a) => $a->session->date->toDateString())->sort()->values()->all();
        $this->assertSame(['2027-01-12', '2027-01-19'], $counting());

        $pause = StudentPause::query()->create(['user_id' => $this->ana->id, 'starts_on' => '2027-01-13', 'ends_on' => '2027-01-19']);
        $this->assertSame(['2027-01-12'], $counting());
        $pause->update(['starts_on' => '2027-01-12', 'ends_on' => '2027-01-18']);
        $this->assertSame(['2027-01-19'], $counting());
    }

    public function test_a_pause_counts_on_its_first_and_last_day_and_two_do_not_share_one(): void
    {
        $url = "/api/manager/students/{$this->ana->id}/pauses";
        $this->actingAs($this->manager)->postJson($url, ['starts_on' => '2027-01-12', 'ends_on' => '2027-01-19'])->assertCreated();
        $pause = StudentPause::query()->sole();
        $on = fn (string $day) => [$pause->covers($day), StudentPause::query()->on($day)->exists()];
        $this->assertSame([[false, false], [true, true], [true, true], [false, false]],
            array_map($on, ['2027-01-11', '2027-01-12', '2027-01-19', '2027-01-20']));

        $this->postJson($url, ['starts_on' => '2027-01-19', 'ends_on' => '2027-01-25'])->assertUnprocessable();
        $this->postJson($url, ['starts_on' => '2027-01-11', 'ends_on' => '2027-01-12'])->assertUnprocessable();
        $this->postJson($url, ['starts_on' => '2027-01-20', 'ends_on' => '2027-01-25'])->assertCreated();
    }

    public function test_a_holiday_shows_on_a_page_that_ends_or_starts_with_it(): void
    {
        Holiday::query()->create(['name' => 'Snow', 'starts_on' => '2027-01-13', 'ends_on' => '2027-01-14']);
        $shown = fn (string $from, string $to) => $this->actingAs($this->ana)->getJson("/api/student/sessions?from=$from&to=$to")->assertOk()->json('holidays') !== [];
        $this->assertSame([false, true, true, false],
            [$shown('2027-01-04', '2027-01-12'), $shown('2027-01-04', '2027-01-13'), $shown('2027-01-14', '2027-01-20'), $shown('2027-01-15', '2027-01-20')]);
    }

    public function test_two_terms_do_not_share_a_day(): void
    {
        $spring = ['name' => 'Spring', 'ends_on' => '2027-04-30', 'period' => 'monthly'];
        $this->actingAs($this->manager)->postJson('/api/manager/terms', $spring + ['starts_on' => '2027-02-28'])->assertUnprocessable();
        $this->postJson('/api/manager/terms', ['starts_on' => '2026-12-01', 'ends_on' => '2027-01-04'] + $spring)->assertUnprocessable();
        $this->postJson('/api/manager/terms', $spring + ['starts_on' => '2027-03-01'])->assertCreated();
    }

    public function test_a_shorter_term_keeps_whoever_starts_on_its_last_day(): void
    {
        $this->enrol($this->ana, 'follower')->update(['starts_on' => '2027-02-16']);
        $this->enrol($this->eva, 'follower')->update(['starts_on' => '2027-02-17']);
        $this->actingAs($this->manager)->putJson('/api/manager/terms/'.$this->term->id, [
            'name' => 'Winter', 'starts_on' => '2027-01-04', 'ends_on' => '2027-02-16', 'period' => 'monthly', 'confirm' => true,
        ])->assertOk();
        $this->assertSame([$this->ana->id], Enrolment::query()->pluck('user_id')->all());
    }

    public function test_a_term_runs_until_the_end_of_its_last_day(): void
    {
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        $remind = fn () => $this->actingAs($this->manager)->postJson('/api/manager/students/reminders', ['term_id' => $this->term->id, 'ids' => [$this->ana->id]]);
        $this->today('2027-02-28');
        $this->assertTrue(app(SchoolClock::class)->currentTerm()->is($this->term));
        $remind()->assertOk();
        $this->today('2027-03-01');
        $this->assertTrue(app(SchoolClock::class)->currentTerm()->is($spring));
        $remind()->assertUnprocessable();
    }

    public function test_the_card_of_a_term_shows_from_two_weeks_before_its_end_to_thirty_days_after(): void
    {
        $this->enrol($this->ana, 'follower');
        $offered = function (string $day): bool {
            $this->today($day);

            return $this->actingAs($this->ana)->getJson('/api/student/term-summary')->assertOk()->json('offered');
        };
        $this->assertSame([false, true, true, true, false],
            array_map($offered, ['2027-02-13', '2027-02-14', '2027-02-28', '2027-03-30', '2027-03-31']));
    }

    public function test_a_room_used_today_is_not_deleted(): void
    {
        $small = Room::query()->create(['name' => 'Small']);
        $this->sessionOn('2027-01-12')->update(['own_room_id' => $small->id]);
        $this->actingAs($this->manager);
        $this->today('2027-01-12');
        $this->deleteJson("/api/manager/rooms/$small->id")->assertUnprocessable();
        $this->today('2027-01-13');
        $this->deleteJson("/api/manager/rooms/$small->id")->assertSuccessful();
    }

    public function test_an_event_is_over_the_day_after(): void
    {
        $event = Event::query()->create(['name' => 'Social', 'kind' => 'social', 'state' => 'published', 'published_at' => now()]);
        $event->dates()->create(['starts_on' => '2027-01-23']);
        $this->actingAs($this->ana);
        $this->today('2027-01-23');
        $this->getJson("/api/events/$event->id")->assertJsonPath('data.past', false)->assertJsonPath('data.next.starts_on', '2027-01-23');
        $this->today('2027-01-24');
        $this->getJson("/api/events/$event->id")->assertJsonPath('data.past', true)->assertJsonPath('data.next', null);
        // It stays on the page for thirty days.
        $this->today('2027-02-22');
        $this->getJson('/api/events')->assertJsonCount(1, 'data');
        $this->today('2027-02-23');
        $this->getJson('/api/events')->assertJsonCount(0, 'data');
    }

    public function test_a_recovery_and_a_recap_last_until_the_end_of_their_last_day(): void
    {
        Setting::current()->update(['recovery_days' => 14, 'recaps_enabled' => true, 'recap_days' => 30]);
        $this->enrol($this->ana, 'follower');
        $missed = $this->sessionOn('2027-01-05');
        $this->ana->absences()->create(['class_session_id' => $missed->id, 'late' => false, 'noticed_at' => '2027-01-04 12:00:00']);
        SessionRecap::query()->create(['class_session_id' => $this->sessionOn('2027-01-12')->id, 'user_id' => $this->manager->id, 'state' => 'ready', 'file' => 'a.mp4', 'size' => 1, 'published_at' => now()]);

        $this->actingAs($this->ana);
        $left = function (string $day): int {
            $this->today($day);

            return $this->getJson('/api/student/absences')->assertOk()->json('recoveries');
        };
        $this->assertSame([1, 0], [$left('2027-01-19'), $left('2027-01-20')]);
        $kept = function (string $day): bool {
            $this->today($day);

            return $this->actingAs($this->manager)->getJson('/api/recaps')->assertOk()->json('data') !== [];
        };
        $this->assertSame([true, false], [$kept('2027-02-11'), $kept('2027-02-12')]);
    }

    public function test_a_challenge_runs_from_its_first_to_its_last_day(): void
    {
        $this->enrol($this->ana, 'follower');
        Challenge::query()->create(['title' => 'Dance', 'target' => 100, 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-19']);
        $state = function (string $day): ?string {
            $this->today($day, '20:00:00');

            return $this->actingAs($this->ana)->getJson('/api/student/challenges')->assertOk()->json('data.0.state');
        };
        // Seen from a week before to two weeks after.
        $this->assertSame([null, 'upcoming', 'upcoming', 'running', 'running', 'ended', 'ended', null], array_map($state, [
            '2027-01-04', '2027-01-05', '2027-01-11', '2027-01-12', '2027-01-19', '2027-01-20', '2027-02-02', '2027-02-03',
        ]));
        // Danced on both days.
        $this->today('2027-01-20');
        $this->getJson('/api/student/challenges')->assertJsonPath('data.0.mine', 2);
    }

    public function test_a_term_is_not_renewed_from_two_weeks_before_the_next(): void
    {
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        foreach ([$this->ana, $this->ben, $this->eva, User::factory()->create()] as $student) {
            $this->enrol($student, 'follower');
        }
        // One in four has renewed: enough for the list to look at the rest.
        $this->enrol($this->eva, 'follower', term: $spring);
        $names = function (string $day): array {
            $this->today($day);

            return $this->actingAs($this->manager)->getJson('/api/manager/students/drifting')->assertOk()->json('data.*.name');
        };
        $this->assertSame([], $names('2027-02-14'));
        $this->assertCount(3, $names('2027-02-15'));
    }

    public function test_a_whole_term_danced_earns_its_badges_the_day_after_it_ends(): void
    {
        $this->enrol($this->ana, 'follower');
        $earned = function (string $day): array {
            $this->today($day);

            return collect($this->actingAs($this->ana)->getJson('/api/student/achievements')->assertOk()->json('badges'))
                ->filter(fn (array $b) => in_array($b['key'], ['solid_term', 'full_month'], true) && $b['earned'] !== [])
                ->mapWithKeys(fn (array $b) => [$b['key'] => count($b['earned'])])->sortKeys()->all();
        };
        // January had four classes, the fewest a month needs; the term has eight, the fewest a term needs.
        $this->assertSame(['full_month' => 1], $earned('2027-02-28'));
        $this->assertSame(['full_month' => 2, 'solid_term' => 1], $earned('2027-03-01'));
    }
}
