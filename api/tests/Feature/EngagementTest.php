<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\Achievement;
use App\Models\Challenge;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RecoveryUse;
use App\Models\RenewalAnswer;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Keeping students dancing: pauses, the "drifting away" list, goals,
 * challenges, the term card and the teachers' calendar link.
 *
 * Today is Monday 2027-01-25. Lindy hop Beginners runs on Tuesdays at 19:00
 * in December, January and February; Balboa on Thursdays. Held so far in
 * January: the 5th, 12th and 19th.
 *
 * - Ana missed her last three classes (and is in February).
 * - Bea danced all of December, then missed two of the last four.
 * - Cris danced everything but is not in February.
 * - Dani was in December only.
 * - Eva is on a pause for an injury from 10 January (and not in February).
 * - Fede danced everything and is in February.
 * - Gil is not in February, but a manager reached out to her last week.
 */
class EngagementTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private DanceClass $lindy;

    private DanceClass $balboa;

    private Term $december;

    private Term $january;

    private Term $february;

    /** @var array<string, User> */
    private array $s = [];

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-11-20 08:00:00');
        $this->makeSchool(['max_absences_per_term' => 1]);
        $this->manager = User::factory()->manager()->create();
        $this->lindy = $this->makeClass();
        $this->balboa = $this->makeClass('Balboa', weekday: 4);
        $term = fn (string $name, string $from, string $to) => $this->makeTerm($name, $from, $to);
        $this->december = $term('December', '2026-12-01', '2026-12-31');
        $this->january = $term('January', '2027-01-01', '2027-01-31');
        $this->february = $term('February', '2027-02-01', '2027-02-28');
        app(SessionScheduler::class)->syncAll();

        $terms = [
            'Ana' => ['december', 'january', 'february'], 'Bea' => ['december', 'january', 'february'],
            'Cris' => ['december', 'january'], 'Dani' => ['december'], 'Eva' => ['december', 'january'],
            'Fede' => ['december', 'january', 'february'], 'Gil' => ['december', 'january'],
        ];
        foreach ($terms as $name => $in) {
            $this->s[$name] = User::factory()->create(['name' => $name]);
            foreach ($in as $t) {
                Enrolment::query()->create(['user_id' => $this->s[$name]->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->{$t}->id, 'role' => 'follower']);
            }
        }
        CarbonImmutable::setTestNow('2027-01-08 10:00:00');
        foreach (['2027-01-12', '2027-01-19'] as $d) {
            $this->absent('Ana', $d);
            $this->absent('Bea', $d);
        }
        $this->absent('Ana', '2027-01-05');
        // Eva told the school about the 12th before her injury pause was set.
        $this->absent('Eva', '2027-01-12');
        StudentPause::query()->create(['user_id' => $this->s['Eva']->id, 'starts_on' => '2027-01-10', 'ends_on' => '2027-02-10', 'reason' => 'Injury']);
        CarbonImmutable::setTestNow('2027-01-25 10:00:00');
        $this->s['Gil']->forceFill(['reached_out_at' => now()->subDays(5)])->save();
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function on(string $date, ?DanceClass $class = null): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', ($class ?? $this->lindy)->id)->where('date', $date)->sole();
    }

    private function absent(string $name, string $date): void
    {
        Absence::query()->create(['user_id' => $this->s[$name]->id, 'class_session_id' => $this->on($date)->id, 'noticed_at' => now(), 'late' => false]);
    }

    public function test_a_student_on_a_pause_is_off_the_class_list(): void
    {
        $res = $this->actingAs($this->manager)->getJson('/api/manager/sessions/'.$this->on('2027-01-19')->id)->assertOk();

        $this->assertNotContains('Eva', array_column($res->json('data.students'), 'name'));
        $res->assertJsonPath('data.paused', [['user_id' => $this->s['Eva']->id, 'name' => 'Eva']])
            ->assertJsonPath('data.counts.enrolled.total', 5);
        // The 5th was before the pause.
        $this->getJson('/api/manager/sessions/'.$this->on('2027-01-05')->id)->assertJsonPath('data.paused', [])
            ->assertJsonPath('data.counts.enrolled.total', 6);

        $teacher = User::factory()->teacher()->create();
        $this->lindy->teachers()->attach($teacher->id);
        $this->actingAs($teacher)->getJson('/api/teacher/sessions/'.$this->on('2027-01-19')->id)
            ->assertJsonPath('data.paused.0.name', 'Eva');
    }

    public function test_nothing_counts_for_or_against_a_student_on_a_pause(): void
    {
        $eva = $this->s['Eva'];
        // Only the 5th is in her January; the 12th and 19th are paused.
        $this->actingAs($eva)->getJson('/api/student/progress')->assertJsonPath('summary.held', 1)
            ->assertJsonPath('summary.notices', 0)
            ->assertJsonPath('goal.planned', 1);

        $calendar = $this->getJson('/api/student/sessions?from=2027-01-01&to=2027-01-31')->assertOk();
        $week = collect($calendar->json('data'))->keyBy('date');
        $this->assertTrue($week['2027-01-26']['paused']);
        $this->assertFalse($week['2027-01-26']['can_report']);
        $this->assertFalse($week['2027-01-05']['paused']);
        // The notice for the 12th no longer uses up her one absence of the term.
        $calendar->assertJsonPath('absence_limit.used.'.$this->january->id, 0);

        $this->postJson('/api/student/sessions/'.$this->on('2027-01-26')->id.'/absence')->assertStatus(422)
            ->assertJsonPath('message', 'This date is in a pause (an injury, a trip...): nothing to report.');
    }

    public function test_the_calendar_link_shows_paused_dates_as_free(): void
    {
        $path = parse_url($this->actingAs($this->s['Eva'])->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $this->app['auth']->forgetGuards();
        $ics = $this->get($path)->assertOk()->getContent();

        // 5 in December, 4 in January: the 12th (also an absence) to the 26th are tentative.
        $this->assertSame(9, substr_count($ics, 'BEGIN:VEVENT'));
        $this->assertSame(3, substr_count($ics, 'STATUS:TENTATIVE'));
    }

    public function test_managers_add_change_and_remove_pauses(): void
    {
        $fede = $this->s['Fede'];
        $this->actingAs($this->manager);
        $id = $this->postJson("/api/manager/students/{$fede->id}/pauses", ['starts_on' => '2027-02-01', 'reason' => 'Trip'])
            ->assertCreated()->assertJsonPath('data.ends_on', null)->json('data.id');
        $this->getJson("/api/manager/students/{$fede->id}")->assertJsonPath('data.pauses.0.reason', 'Trip');

        // An open pause covers every later date.
        $this->postJson("/api/manager/students/{$fede->id}/pauses", ['starts_on' => '2027-03-01', 'ends_on' => '2027-03-05'])
            ->assertStatus(422)->assertJsonPath('message', 'This student already has a pause on some of these dates.');
        $this->putJson("/api/manager/pauses/{$id}", ['starts_on' => '2027-02-01', 'ends_on' => '2027-02-14', 'reason' => null])
            ->assertOk()->assertJsonPath('data.ends_on', '2027-02-14');
        $this->postJson("/api/manager/students/{$fede->id}/pauses", ['starts_on' => '2027-03-01', 'ends_on' => '2027-03-05'])->assertCreated();
        $this->postJson("/api/manager/students/{$fede->id}/pauses", ['starts_on' => '2027-03-05', 'ends_on' => '2027-03-01'])->assertStatus(422);
        $this->postJson("/api/manager/students/{$this->manager->id}/pauses", ['starts_on' => '2027-03-10'])->assertNotFound();

        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->assertSame(1, StudentPause::query()->where('user_id', $fede->id)->count());
        $this->actingAs($fede)->postJson("/api/manager/students/{$fede->id}/pauses", ['starts_on' => '2027-04-01'])->assertForbidden();
    }

    public function test_the_list_of_students_drifting_away(): void
    {
        $res = $this->actingAs($this->manager)->getJson('/api/manager/students/drifting')->assertOk();

        $this->assertSame(['Ana', 'Bea', 'Cris', 'Dani'], array_column($res->json('data'), 'name'));
        $res->assertJsonPath('data.0.reasons', [['kind' => 'missed_row', 'count' => 3]])
            ->assertJsonPath('data.0.last_danced', '2026-12-29')
            ->assertJsonPath('data.1.reasons', [['kind' => 'falling', 'before' => 1, 'now' => 0.5]])
            ->assertJsonPath('data.2.reasons', [['kind' => 'not_renewed', 'term' => 'February']])
            ->assertJsonPath('data.3.reasons', [['kind' => 'not_back', 'term' => 'December']])
            // Gil, whom a manager got in touch with.
            ->assertJsonPath('reached_out', 1);
    }

    public function test_who_answered_about_the_next_term_is_not_drifting_away(): void
    {
        $december = Term::query()->where('name', 'December')->sole();
        RenewalAnswer::query()->create(['term_id' => $this->january->id, 'user_id' => $this->s['Cris']->id, 'going_on' => true]);
        RenewalAnswer::query()->create(['term_id' => $december->id, 'user_id' => $this->s['Dani']->id, 'going_on' => false]);

        $res = $this->actingAs($this->manager)->getJson('/api/manager/students/drifting')->assertOk();
        $this->assertSame(['Ana', 'Bea'], array_column($res->json('data'), 'name'));
    }

    public function test_a_student_who_has_just_joined_is_not_asked_about_the_next_term(): void
    {
        $hugo = User::factory()->create(['name' => 'Hugo']);
        $enrolment = Enrolment::query()->create(['user_id' => $hugo->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->january->id, 'role' => 'leader', 'starts_on' => '2027-01-25']);
        $names = fn () => array_column($this->actingAs($this->manager)->getJson('/api/manager/students/drifting')->assertOk()->json('data'), 'name');
        $this->assertNotContains('Hugo', $names());

        // In since the start of January, he would be.
        $enrolment->update(['starts_on' => null]);
        $this->assertContains('Hugo', $names());
    }

    public function test_nobody_is_flagged_for_not_renewing_before_the_school_starts_renewals(): void
    {
        // Only Fede in February so far: 1 of 6, under a quarter.
        Enrolment::query()->where('term_id', $this->february->id)->whereIn('user_id', [$this->s['Ana']->id, $this->s['Bea']->id])->delete();

        $res = $this->actingAs($this->manager)->getJson('/api/manager/students/drifting')->assertOk();
        $this->assertNotContains('Cris', array_column($res->json('data'), 'name'));
    }

    public function test_reaching_out_takes_a_student_off_the_list_for_a_month(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/students/{$this->s['Cris']->id}/reached-out", ['done' => true])
            ->assertOk()->assertJsonPath('reached_out_at', '2027-01-25T10:00:00Z');
        $this->getJson('/api/manager/students/drifting')->assertJsonPath('reached_out', 2)
            ->assertJsonMissing(['name' => 'Cris']);

        CarbonImmutable::setTestNow('2027-02-25 10:00:00');
        // A month later she is back on it: still not in February.
        $this->assertContains('Cris', array_column($this->getJson('/api/manager/students/drifting')->json('data'), 'name'));

        $this->putJson("/api/manager/students/{$this->s['Gil']->id}/reached-out", ['done' => false])->assertJsonPath('reached_out_at', null);
        $this->actingAs($this->s['Ana'])->getJson('/api/manager/students/drifting')->assertForbidden();
    }

    private function term(string $name): int
    {
        return Term::query()->where('name', $name)->valueOrFail('id');
    }

    public function test_a_student_sets_a_goal_for_the_term(): void
    {
        $fede = $this->s['Fede'];
        $this->actingAs($fede)->getJson('/api/student/progress')
            ->assertJsonPath('goal', ['classes' => null, 'planned' => 4, 'danced' => 3, 'reached' => false]);

        $this->putJson('/api/student/goal', ['classes' => 3, 'term_id' => $this->term('January')])->assertOk();
        $this->getJson('/api/student/progress')->assertJsonPath('goal.classes', 3)->assertJsonPath('goal.reached', true);
        $this->getJson('/api/student/progress?period=year')->assertJsonPath('goal', null);

        $this->putJson('/api/student/goal', ['classes' => 0, 'term_id' => $this->term('January')])->assertStatus(422);
        $this->putJson('/api/student/goal', ['classes' => null, 'term_id' => $this->term('January')])->assertOk();
        $this->getJson('/api/student/progress')->assertJsonPath('goal.classes', null);

        // Typed for a term that has given way to another since.
        $this->putJson('/api/student/goal', ['classes' => 3, 'term_id' => $this->term('December')])
            ->assertUnprocessable()->assertJsonPath('message', __('students.goal_term_over'));
    }

    public function test_a_challenge_counts_the_classes_danced_together(): void
    {
        RecoveryUse::query()->create(['user_id' => $this->s['Fede']->id, 'used_on' => '2027-01-21']);
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/challenges', [
            'title' => 'January together', 'target' => 20, 'starts_on' => '2027-01-01', 'ends_on' => '2027-01-31',
        ])->assertCreated()->json('data.id');
        $this->postJson('/api/manager/challenges', [
            'title' => 'Balboa week', 'target' => 5, 'starts_on' => '2027-01-20', 'ends_on' => '2027-01-27', 'dance_class_id' => $this->balboa->id,
        ])->assertCreated()->assertJsonPath('data.class.name', 'Balboa Beginners');
        $this->postJson('/api/manager/challenges', ['title' => 'x', 'target' => 5, 'starts_on' => '2027-02-02', 'ends_on' => '2027-02-01'])->assertStatus(422);

        // Bea 1, Cris 3, Eva 1 (then paused), Fede 3 and a recovery, Gil 3; Ana none.
        $this->getJson('/api/manager/challenges')->assertJsonPath('data.0.title', 'January together')
            ->assertJsonPath('data.0.total', 12)->assertJsonPath('data.0.people', 5)->assertJsonPath('data.0.state', 'running');

        $mine = $this->actingAs($this->s['Fede'])->getJson('/api/student/challenges')->assertOk();
        $this->assertSame(['January together'], array_column($mine->json('data'), 'title'), 'Not the class she is not in.');
        $mine->assertJsonPath('data.0.mine', 4)->assertJsonPath('data.0.total', 12)->assertJsonPath('data.0.target', 20);

        $this->actingAs($this->manager)->putJson("/api/manager/challenges/{$id}", [
            'title' => 'December', 'target' => 10, 'starts_on' => '2026-12-01', 'ends_on' => '2026-12-31',
        ])->assertJsonPath('data.state', 'ended')->assertJsonPath('data.total', 35);
        $this->deleteJson("/api/manager/challenges/{$id}")->assertNoContent();
        $this->assertSame(1, Challenge::query()->count());
    }

    public function test_the_term_on_one_card(): void
    {
        $fede = $this->s['Fede'];
        Achievement::query()->create(['user_id' => $fede->id, 'badge' => 'classes', 'step' => 10, 'earned_at' => '2027-01-12 19:00:00']);
        Achievement::query()->create(['user_id' => $fede->id, 'badge' => 'classes', 'step' => 1, 'earned_at' => '2026-12-01 19:00:00']);
        $this->actingAs($fede)->putJson('/api/student/goal', ['classes' => 3, 'term_id' => $this->term('January')]);

        // January ends in six days, so Home offers its card.
        $this->getJson('/api/student/term-summary')->assertOk()
            ->assertJsonPath('offered', true)
            ->assertJsonPath('term.name', 'January')
            ->assertJsonPath('term.finished', false)
            ->assertJsonPath('school', 'Swing')
            ->assertJsonPath('summary.danced', 3)
            ->assertJsonPath('top_style', ['name' => 'Lindy hop', 'danced' => 3])
            ->assertJsonPath('longest_run', 3)
            ->assertJsonPath('badges', [['key' => 'classes', 'step' => 10, 'name' => null]])
            ->assertJsonPath('goal', ['classes' => 3, 'reached' => true]);

        $this->getJson('/api/student/term-summary?term_id='.$this->december->id)
            ->assertJsonPath('offered', false)->assertJsonPath('term.finished', true)->assertJsonPath('summary.danced', 5);
        $this->actingAs($this->s['Dani'])->getJson('/api/student/term-summary?term_id='.$this->january->id)->assertNotFound();

        // Bea missed some: a share, not a whole number.
        $this->actingAs($this->s['Bea'])->getJson('/api/student/term-summary')->assertOk()
            ->assertJsonPath('summary.attendance', fn ($share) => $share > 0 && $share < 1);

        // For a month after a term, Home offers that one.
        CarbonImmutable::setTestNow('2027-01-12 10:00:00');
        $this->actingAs($fede)->getJson('/api/student/term-summary')->assertJsonPath('offered', true)->assertJsonPath('term.name', 'December');
        // Long after, nothing is offered, but the card can still be made.
        CarbonImmutable::setTestNow('2027-04-12 10:00:00');
        $this->getJson('/api/student/term-summary')->assertJsonPath('offered', false)->assertJsonPath('term.name', 'February');
    }

    public function test_a_teacher_subscribes_to_the_classes_they_teach(): void
    {
        $marta = User::factory()->teacher()->create(['name' => 'Marta']);
        $this->lindy->teachers()->attach($marta->id);
        $this->on('2027-01-26')->update(['status' => SessionStatus::Cancelled]);

        $url = $this->actingAs($marta)->getJson('/api/teacher/calendar-link')->assertOk()->json('url');
        $this->assertNotSame($url, $this->postJson('/api/teacher/calendar-link/reset')->json('url'));
        $url = $this->getJson('/api/teacher/calendar-link')->json('url');
        $this->actingAs($this->s['Ana'])->getJson('/api/teacher/calendar-link')->assertForbidden();

        $this->app['auth']->forgetGuards();
        $ics = $this->get(parse_url($url, PHP_URL_PATH))->assertOk()->getContent();
        // December to February of Lindy hop, none of Balboa.
        $this->assertSame(13, substr_count($ics, 'BEGIN:VEVENT'));
        $this->assertStringNotContainsString('Balboa', $ics);
        $this->assertSame(1, substr_count($ics, 'STATUS:CANCELLED'));
        $this->assertSame(0, substr_count($ics, 'STATUS:TENTATIVE'));
    }
}
