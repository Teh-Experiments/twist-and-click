<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\RecoveryUse;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Progress\HistoryEntry;
use App\Support\Progress\Runs;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Collection;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * A student's progress page. Today is Monday 2027-01-18. Fran took Lindy hop
 * Beginners on Tuesdays in December, and in January Lindy hop Intermediate
 * on Thursdays and Balboa on Tuesdays.
 */
class ProgressTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $fran;

    private DanceClass $beginners;

    private DanceClass $intermediate;

    private DanceClass $balboa;

    private Term $december;

    private Term $january;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-12-01 08:00:00');
        $this->makeSchool();
        $this->beginners = $this->makeClass();
        $this->intermediate = $this->makeClass(level: 'Intermediate', weekday: 4, position: 2);
        $this->balboa = $this->makeClass('Balboa', at: '20:30');
        $this->december = $this->makeTerm('December', '2026-12-01', '2026-12-31');
        $this->january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        Holiday::query()->create(['name' => 'Christmas', 'starts_on' => '2026-12-24', 'ends_on' => '2026-12-25']);
        app(SessionScheduler::class)->syncAll();

        $this->fran = User::factory()->create(['name' => 'Fran']);
        $this->enrol($this->beginners, $this->december, 'follower');
        $this->enrol($this->intermediate, $this->january, 'follower');
        $this->enrol($this->balboa, $this->january, 'leader');
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');

        // A notice in time, made up with a recovery that week; a late one in January.
        $this->absent($this->beginners, '2026-12-15');
        RecoveryUse::query()->create(['user_id' => $this->fran->id, 'used_on' => '2026-12-18']);
        $this->absent($this->intermediate, '2027-01-14', late: true);
        // And an open spot covered in the Beginners class.
        SpotClaim::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->on($this->beginners, '2027-01-05')->id, 'role' => 'follower', 'claimed_at' => now()]);
    }

    private function enrol(DanceClass $class, Term $term, string $role): void
    {
        Enrolment::query()->create(['user_id' => $this->fran->id, 'dance_class_id' => $class->id, 'term_id' => $term->id, 'role' => $role]);
    }

    private function on(DanceClass $class, string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('date', $date)->firstOrFail();
    }

    private function absent(DanceClass $class, string $date, bool $late = false): void
    {
        Absence::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->on($class, $date)->id, 'noticed_at' => now(), 'late' => $late]);
    }

    public function test_this_term_with_the_one_before_to_compare(): void
    {
        $res = $this->actingAs($this->fran)->getJson('/api/student/progress')->assertOk();

        $res->assertJsonPath('period', 'term')
            ->assertJsonPath('term.name', 'January')
            ->assertJsonPath('summary', [
                'held' => 4, 'own_danced' => 3, 'attendance' => 0.75, 'danced' => 4, 'minutes' => 240,
                'spots' => 1, 'recoveries' => 0, 'notices' => 0, 'late' => 1,
            ])
            ->assertJsonPath('previous.name', 'December')
            ->assertJsonPath('previous.held', 5)
            ->assertJsonPath('previous.own_danced', 4)
            ->assertJsonPath('previous.recoveries', 1)
            ->assertJsonPath('previous.danced', 5)
            ->assertJsonPath('previous.notices', 1)
            ->assertJsonPath('roles', ['leader' => 2, 'follower' => 2, 'both' => 0]);
        $this->assertSame(['Balboa', 'Lindy hop'], array_column($res->json('disciplines'), 'name'));
        $this->assertSame([2, 2], array_column($res->json('disciplines'), 'danced'));
    }

    public function test_this_year_and_ever(): void
    {
        $this->actingAs($this->fran)->getJson('/api/student/progress?period=year')->assertOk()
            ->assertJsonPath('summary.held', 4)
            ->assertJsonPath('previous', null);

        $all = $this->getJson('/api/student/progress?period=all')->assertOk();
        $all->assertJsonPath('summary.held', 9)
            ->assertJsonPath('summary.own_danced', 7)
            ->assertJsonPath('summary.danced', 9)
            ->assertJsonPath('summary.minutes', 480)
            ->assertJsonPath('disciplines.0', ['id' => $this->beginners->discipline_id, 'name' => 'Lindy hop', 'colour' => null, 'danced' => 6, 'minutes' => 360])
            ->assertJsonPath('roles.follower', 6);
        $this->assertSame(['Lindy hop', 'Balboa'], array_column($all->json('styles'), 'name'));
    }

    public function test_the_manager_and_the_student_see_the_same_numbers(): void
    {
        $manager = User::factory()->manager()->create();
        $theirs = $this->actingAs($manager)->getJson("/api/manager/stats/students/{$this->fran->id}?term=all")->assertOk()->json('totals');
        $mine = $this->actingAs($this->fran)->getJson('/api/student/progress?period=all')->assertOk()->json('summary');

        $this->assertSame($theirs['sessions'], $mine['held']);
        $this->assertSame($theirs['sessions'] - $theirs['absences'], $mine['own_danced']);
        $this->assertEquals($theirs['attendance'], $mine['attendance']);
        $this->assertSame($theirs['spots_taken'], $mine['spots']);
        $this->assertSame($theirs['in_time'], $mine['notices']);
        $this->assertSame($theirs['late'], $mine['late']);
    }

    public function test_the_last_twelve_weeks_day_by_day_and_week_by_week(): void
    {
        $res = $this->actingAs($this->fran)->getJson('/api/student/progress')->assertOk();

        $res->assertJsonPath('activity.from', '2026-11-02')
            ->assertJsonPath('activity.to', '2027-01-18')
            ->assertJsonCount(11, 'activity.days')
            ->assertJsonPath('activity.days.0', [
                'date' => '2026-12-01', 'kind' => 'class', 'outcome' => 'danced',
                'discipline' => ['id' => $this->beginners->discipline_id, 'name' => 'Lindy hop', 'colour' => null], 'level' => 'Beginners', 'start' => '19:00',
            ])
            ->assertJsonPath('activity.holidays', [['name' => 'Christmas', 'starts_on' => '2026-12-24', 'ends_on' => '2026-12-25']])
            ->assertJsonCount(12, 'weeks')
            ->assertJsonPath('weeks.11', ['week' => '2027-01-18', 'danced' => 0, 'minutes' => 0, 'parts' => []])
            ->assertJsonPath('weeks.9.week', '2027-01-04')
            ->assertJsonPath('weeks.9.danced', 3)
            ->assertJsonPath('weeks.9.parts', [
                ['id' => $this->beginners->discipline_id, 'danced' => 2],
                ['id' => $this->balboa->discipline_id, 'danced' => 1],
            ]);
        $days = collect($res->json('activity.days'))->keyBy(fn ($d) => $d['date'].' '.$d['kind']);
        $this->assertSame('notice', $days['2026-12-15 class']['outcome']);
        $this->assertSame('late', $days['2027-01-14 class']['outcome']);
        $this->assertNull($days['2026-12-18 recovery']['discipline']);
        // The recovery has no style: it is the week's part 0.
        $this->assertSame([['id' => 0, 'danced' => 1]], $res->json('weeks.6.parts'));
    }

    public function test_their_bests(): void
    {
        $res = $this->actingAs($this->fran)->getJson('/api/student/progress')->assertOk();

        $res->assertJsonMissingPath('levels')
            ->assertJsonPath('bests', [
                'since' => '2026-12-01', 'danced' => 9, 'minutes' => 480,
                'busiest_week' => ['week' => '2027-01-04', 'danced' => 3],
                'best_term' => ['name' => 'December', 'held' => 5, 'attendance' => 0.8],
            ]);
    }

    public function test_a_no_show_recorded_by_the_school_is_told_apart(): void
    {
        $teacher = User::factory()->manager()->create();
        $session = $this->on($this->balboa, '2027-01-12');
        Absence::query()->create([
            'user_id' => $this->fran->id, 'class_session_id' => $session->id, 'late' => true,
            'noticed_at' => $session->starts_at->addMinutes(10), 'recorded_by' => $teacher->id,
        ]);

        $days = collect($this->actingAs($this->fran)->getJson('/api/student/progress')->json('activity.days'));
        $this->assertSame('no_show', $days->firstWhere('date', '2027-01-12')['outcome']);
    }

    public function test_a_recovery_on_the_day_of_a_covered_spot_counts_once(): void
    {
        RecoveryUse::query()->create(['user_id' => $this->fran->id, 'used_on' => '2027-01-05']);

        $this->actingAs($this->fran)->getJson('/api/student/progress')->assertOk()
            ->assertJsonPath('summary.danced', 4)
            ->assertJsonPath('summary.recoveries', 0);
    }

    public function test_a_new_student_gets_an_empty_page_and_others_none(): void
    {
        $this->actingAs(User::factory()->create())->getJson('/api/student/progress')->assertOk()
            ->assertJsonPath('summary.held', 0)
            ->assertJsonPath('summary.attendance', null)
            ->assertJsonPath('bests.since', null)
            ->assertJsonPath('bests.busiest_week', null)
            ->assertJsonPath('bests.best_term', null);
        $this->getJson('/api/student/progress?period=decade')->assertUnprocessable();
        $this->actingAs(User::factory()->manager()->create())->getJson('/api/student/progress')->assertForbidden();
    }

    public function test_a_school_without_terms_still_answers(): void
    {
        $student = User::factory()->create();
        Enrolment::query()->delete();
        ClassSession::query()->delete();
        Term::query()->delete();

        $this->actingAs($student)->getJson('/api/student/progress')->assertOk()
            ->assertJsonPath('term', null)
            ->assertJsonPath('summary.danced', 0);
    }

    /** A week of entries for the runs: 'd' danced, 'n' notice in time, 'l' late. */
    private function weeks(string ...$weeks): Collection
    {
        $monday = CarbonImmutable::parse('2026-09-07');
        $entries = collect();
        foreach ($weeks as $i => $week) {
            foreach (str_split($week) as $day => $what) {
                $at = $monday->addWeeks($i)->addDays($day);
                $entries->push(match ($what) {
                    'd' => HistoryEntry::ofRecovery($at, 'UTC'),
                    'n' => new HistoryEntry(HistoryEntry::KIND_CLASS, HistoryEntry::NOTICE, $at->toDateString(), $at),
                    'l' => new HistoryEntry(HistoryEntry::KIND_CLASS, HistoryEntry::LATE, $at->toDateString(), $at),
                    default => null,
                });
            }
        }

        return $entries->filter()->values();
    }

    public function test_weeks_in_a_row_grow_pause_and_end(): void
    {
        $today = CarbonImmutable::parse('2027-06-01');

        // Three weeks danced; a week with a notice in time pauses; dancing again goes on.
        $run = Runs::of($this->weeks('d', 'dd', 'nd', 'n', 'd'), $today);
        $this->assertSame(['current' => 4, 'longest' => 4, 'paused' => false], $run->toArray());
        $this->assertSame('2026-09-22', $run->reached[3]->toDateString());

        // The run waits through a notice in time, and says so.
        $this->assertSame(['current' => 2, 'longest' => 2, 'paused' => true], Runs::of($this->weeks('d', 'd', 'n'), $today)->toArray());
        // A late notice ends it; the best one is kept.
        $this->assertSame(['current' => 1, 'longest' => 3, 'paused' => false], Runs::of($this->weeks('d', 'd', 'd', 'l', 'd'), $today)->toArray());
        // A notice in time beside a late one is still a lost week.
        $this->assertSame(0, Runs::of($this->weeks('d', 'nl'), $today)->current);
        // Three paused weeks are fine, a fourth is not.
        $this->assertSame(2, Runs::of($this->weeks('d', 'n', 'n', 'n', 'd'), $today)->current);
        $this->assertSame(1, Runs::of($this->weeks('d', 'n', 'n', 'n', 'n', 'd'), $today)->current);
        // A week with nothing in it is skipped.
        $this->assertSame(2, Runs::of($this->weeks('d', '', '', 'd'), $today)->current);
        // The week in progress can add to a run but not end it.
        $this->assertSame(2, Runs::of($this->weeks('d', 'd', 'l'), CarbonImmutable::parse('2026-09-23'))->current);
        $this->assertSame(3, Runs::of($this->weeks('d', 'd', 'ld'), CarbonImmutable::parse('2026-09-23'))->current);
        $this->assertSame(0, Runs::of(collect(), $today)->longest);
    }
}
