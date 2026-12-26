<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * "My levels". Today is Monday 2027-01-18. Lindy hop has four levels, Balboa
 * two and Solo jazz, danced alone, one. There was a term in December and
 * there is one in January.
 */
class StudentLevelsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $fran;

    /** @var array<string, DanceClass> */
    private array $classes = [];

    private Term $december;

    private Term $january;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-12-01 08:00:00');
        $this->makeSchool();
        $weekday = 0;
        foreach (['Lindy hop' => ['Beginners', 'Intermediate', 'Advanced', 'Masters'], 'Balboa' => ['Beginners', 'Intermediate'], 'Solo jazz' => ['Open']] as $style => $levels) {
            foreach ($levels as $i => $level) {
                $this->classes["$style $level"] = $this->makeClass($style, $level, 1 + $weekday++ % 7, partnered: $style !== 'Solo jazz', position: $i + 1);
            }
        }
        $this->december = $this->makeTerm('December', '2026-12-01', '2026-12-31');
        $this->january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        app(SessionScheduler::class)->syncAll();
        $this->fran = User::factory()->create(['name' => 'Fran']);
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
    }

    /** @param  array<string, mixed>  $more */
    private function enrol(string $class, Term $term, ?string $role, array $more = []): Enrolment
    {
        return Enrolment::query()->create(['user_id' => $this->fran->id, 'dance_class_id' => $this->classes[$class]->id, 'term_id' => $term->id, 'role' => $role] + $more);
    }

    private function levels(): TestResponse
    {
        return $this->actingAs($this->fran)->getJson('/api/student/levels')->assertOk();
    }

    public function test_a_level_for_each_role_of_a_style(): void
    {
        $this->enrol('Lindy hop Advanced', $this->january, 'leader');
        $this->enrol('Lindy hop Beginners', $this->january, 'follower');

        $res = $this->levels()->assertJsonCount(1, 'styles');

        $res->assertJsonPath('styles.0.discipline.name', 'Lindy hop')
            ->assertJsonPath('styles.0.active', true)
            // The whole ladder of the style, also the levels they never took.
            ->assertJsonPath('styles.0.ladder.*.name', ['Beginners', 'Intermediate', 'Advanced', 'Masters'])
            ->assertJsonPath('styles.0.roles.0', [
                'role' => 'leader', 'active' => true,
                'level' => ['id' => $this->classes['Lindy hop Advanced']->level_id, 'name' => 'Advanced'], 'step' => 3, 'since' => '2027-01-01',
                'steps' => [['level' => ['id' => $this->classes['Lindy hop Advanced']->level_id, 'name' => 'Advanced'], 'step' => 3, 'since' => '2027-01-01', 'until' => null, 'current' => true]],
            ])
            ->assertJsonPath('styles.0.roles.1.role', 'follower')
            ->assertJsonPath('styles.0.roles.1.level.name', 'Beginners')
            ->assertJsonPath('styles.0.roles.1.step', 1);
    }

    public function test_the_highest_of_todays_classes_and_the_levels_before_it(): void
    {
        $this->enrol('Lindy hop Beginners', $this->december, 'leader');
        $this->enrol('Lindy hop Intermediate', $this->december, 'leader');
        $this->enrol('Lindy hop Intermediate', $this->january, 'leader');
        $this->enrol('Lindy hop Advanced', $this->january, 'leader');

        $this->levels()
            ->assertJsonPath('styles.0.roles.0.level.name', 'Advanced')
            ->assertJsonPath('styles.0.roles.0.since', '2027-01-01')
            ->assertJsonPath('styles.0.roles.0.steps.*.level.name', ['Beginners', 'Intermediate', 'Advanced'])
            ->assertJsonPath('styles.0.roles.0.steps.0.until', '2026-12-31')
            ->assertJsonPath('styles.0.roles.0.steps.0.current', false)
            // In Intermediate since December and still there.
            ->assertJsonPath('styles.0.roles.0.steps.1.since', '2026-12-01')
            ->assertJsonPath('styles.0.roles.0.steps.1.until', null)
            ->assertJsonPath('styles.0.roles.0.steps.2.current', true);
    }

    public function test_a_step_down_shows_the_level_of_today(): void
    {
        $this->enrol('Lindy hop Advanced', $this->december, 'leader');
        $this->enrol('Lindy hop Intermediate', $this->january, 'leader');

        $this->levels()
            ->assertJsonPath('styles.0.roles.0.level.name', 'Intermediate')
            ->assertJsonPath('styles.0.roles.0.step', 2)
            ->assertJsonPath('styles.0.roles.0.steps.*.level.name', ['Advanced', 'Intermediate']);
    }

    public function test_dancing_either_role_counts_for_both_and_a_style_alone_has_no_role(): void
    {
        $this->enrol('Balboa Intermediate', $this->january, 'both');
        $this->enrol('Solo jazz Open', $this->january, null);

        $this->levels()->assertJsonCount(2, 'styles')
            ->assertJsonPath('styles.0.discipline.name', 'Balboa')
            ->assertJsonPath('styles.0.roles.*.role', ['leader', 'follower'])
            ->assertJsonPath('styles.0.roles.*.level.name', ['Intermediate', 'Intermediate'])
            ->assertJsonPath('styles.1.discipline.name', 'Solo jazz')
            ->assertJsonPath('styles.1.ladder.*.name', ['Open'])
            ->assertJsonPath('styles.1.roles.*.role', [null])
            ->assertJsonPath('styles.1.roles.0.step', 1);
    }

    public function test_a_style_or_a_role_they_left_keeps_the_highest_level_reached(): void
    {
        $this->enrol('Balboa Beginners', $this->december, 'follower');
        $this->enrol('Balboa Intermediate', $this->december, 'follower', ['starts_on' => '2026-12-15']);
        $this->enrol('Lindy hop Beginners', $this->december, 'follower');
        $this->enrol('Lindy hop Beginners', $this->january, 'leader');

        $this->levels()
            // What they dance now comes first.
            ->assertJsonPath('styles.*.discipline.name', ['Lindy hop', 'Balboa'])
            ->assertJsonPath('styles.0.active', true)
            ->assertJsonPath('styles.0.roles.*.active', [true, false])
            ->assertJsonPath('styles.0.roles.1.steps.0.until', '2026-12-31')
            ->assertJsonPath('styles.1.active', false)
            ->assertJsonPath('styles.1.roles.0.level.name', 'Intermediate')
            ->assertJsonPath('styles.1.roles.0.since', '2026-12-15')
            ->assertJsonPath('styles.1.roles.0.active', false);
    }

    public function test_only_classes_they_are_in_count(): void
    {
        $this->enrol('Lindy hop Beginners', $this->january, 'follower');
        // Not yet: it starts next week. And a covered spot is a visit, not a level.
        $this->enrol('Lindy hop Intermediate', $this->january, 'follower', ['starts_on' => '2027-01-25']);
        $session = $this->classes['Lindy hop Masters']->sessions()->where('date', '<', '2027-01-18')->firstOrFail();
        SpotClaim::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $session->id, 'role' => 'follower', 'claimed_at' => now()]);

        $this->levels()->assertJsonCount(1, 'styles.0.roles.0.steps')->assertJsonPath('styles.0.roles.0.level.name', 'Beginners');
    }

    public function test_a_term_about_to_start_already_gives_the_level(): void
    {
        CarbonImmutable::setTestNow('2027-02-10 10:00:00');
        $march = $this->makeTerm('March', '2027-03-01', '2027-03-31');
        $this->enrol('Lindy hop Beginners', $this->january, 'follower');
        $this->enrol('Lindy hop Intermediate', $march, 'follower');

        $this->levels()
            ->assertJsonPath('styles.0.roles.0.level.name', 'Intermediate')
            ->assertJsonPath('styles.0.roles.0.since', '2027-03-01')
            ->assertJsonPath('styles.0.roles.0.steps.0.until', '2027-01-31');
    }

    public function test_managers_see_a_students_levels(): void
    {
        $this->enrol('Lindy hop Advanced', $this->january, 'leader');
        $this->enrol('Lindy hop Beginners', $this->january, 'follower');
        $manager = User::factory()->manager()->create();

        $this->actingAs($manager)->getJson("/api/manager/students/{$this->fran->id}/levels")->assertOk()
            ->assertJsonPath('styles.0.roles.*.level.name', ['Advanced', 'Beginners']);
        $this->actingAs($manager)->getJson("/api/manager/students/{$manager->id}/levels")->assertNotFound();
        $this->actingAs($this->fran)->getJson("/api/manager/students/{$this->fran->id}/levels")->assertForbidden();
    }

    public function test_a_new_student_has_none_and_only_students_have_them(): void
    {
        $this->levels()->assertExactJson(['styles' => []]);
        $this->actingAs(User::factory()->manager()->create())->getJson('/api/student/levels')->assertForbidden();
    }
}
