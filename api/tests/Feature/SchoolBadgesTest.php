<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SchoolBadge;
use App\Models\SchoolBadgeAward;
use App\Models\Setting;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * The school's own badges, and what managers see of achievements. Today is
 * Monday 2027-01-18; Ana and Beto take Lindy hop on Tuesdays since November.
 */
class SchoolBadgesTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $ana;

    private User $beto;

    private DanceClass $lindy;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-10-20 08:00:00');
        $this->makeSchool();
        $this->lindy = $this->makeClass();
        $term = $this->makeTerm('Winter', '2026-11-01', '2027-01-31', 'quarterly');
        app(SessionScheduler::class)->syncAll();
        $this->manager = User::factory()->manager()->create();
        $this->ana = User::factory()->create(['name' => 'Ana']);
        $this->beto = User::factory()->create(['name' => 'Beto']);
        foreach ([$this->ana, $this->beto] as $student) {
            Enrolment::query()->create(['user_id' => $student->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $term->id, 'role' => 'leader']);
        }
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
    }

    private function badge(): SchoolBadge
    {
        return SchoolBadge::query()->create(['name' => 'Student of the month', 'description' => 'For the one who lifts the class', 'icon' => 'star', 'tone' => 'peach']);
    }

    public function test_managers_make_change_and_delete_badges(): void
    {
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/badges', ['name' => 'Festival crew', 'icon' => 'rocket', 'tone' => 'sky'])
            ->assertCreated()->assertJsonPath('name', 'Festival crew')->json('id');
        $this->postJson('/api/manager/badges', ['name' => 'X', 'icon' => 'skull', 'tone' => 'sky'])->assertStatus(422);
        $this->postJson('/api/manager/badges', ['name' => 'X', 'icon' => 'star', 'tone' => 'black'])->assertStatus(422);

        $this->putJson("/api/manager/badges/{$id}", ['name' => 'Festival team', 'description' => 'Helped at the festival', 'icon' => 'heart', 'tone' => 'pink'])
            ->assertOk()->assertJsonPath('icon', 'heart');
        $this->getJson('/api/manager/badges')->assertOk()
            ->assertJsonPath('badges.0.name', 'Festival team')
            ->assertJsonPath('badges.0.awards', [])
            ->assertJsonPath('icons.0', 'star')
            ->assertJsonPath('tones', SchoolBadge::TONES);

        $this->postJson("/api/manager/badges/{$id}/awards", ['student_ids' => [$this->ana->id]])->assertCreated();
        $this->deleteJson("/api/manager/badges/{$id}")->assertNoContent();
        $this->assertSame(0, SchoolBadge::query()->count());
        $this->assertSame(0, SchoolBadgeAward::query()->count());
    }

    public function test_a_badge_goes_to_some_students_or_to_a_whole_class(): void
    {
        $badge = $this->badge();
        $this->actingAs($this->manager);

        // Only students get badges: the manager's own number is left out.
        $this->postJson("/api/manager/badges/{$badge->id}/awards", ['student_ids' => [$this->ana->id, $this->manager->id], 'note' => 'Great energy'])
            ->assertCreated()->assertJsonPath('awarded', 1);
        $this->postJson("/api/manager/badges/{$badge->id}/awards", ['class_id' => $this->lindy->id])->assertCreated()->assertJsonPath('awarded', 2);
        $this->postJson("/api/manager/badges/{$badge->id}/awards", [])->assertStatus(422);

        $res = $this->getJson('/api/manager/badges')->assertOk()->assertJsonCount(3, 'badges.0.awards');
        $first = collect($res->json('badges.0.awards'))->firstWhere('note', 'Great energy');
        $this->assertSame(['id' => $this->ana->id, 'name' => 'Ana'], $first['student']);
        $this->assertSame('2027-01-18', $first['awarded_on']);
        $this->assertSame($this->manager->id, SchoolBadgeAward::query()->first()->awarded_by);

        $this->deleteJson("/api/manager/badge-awards/{$first['id']}")->assertNoContent();
        $this->assertSame(2, SchoolBadgeAward::query()->count());
    }

    public function test_the_list_sends_each_badges_latest_awards_and_the_rest_on_request(): void
    {
        $month = $this->badge();
        $crew = SchoolBadge::query()->create(['name' => 'Festival crew', 'icon' => 'rocket', 'tone' => 'sky']);
        foreach (range(1, 10) as $day) {
            $month->awards()->create(['user_id' => User::factory()->create(['name' => "Student {$day}"])->id, 'awarded_by' => $this->manager->id, 'awarded_at' => CarbonImmutable::parse("2027-01-{$day} 12:00")]);
        }
        $crew->awards()->create(['user_id' => $this->ana->id, 'awarded_by' => $this->manager->id, 'awarded_at' => now()]);
        $this->actingAs($this->manager);

        $list = $this->getJson('/api/manager/badges')->assertOk();
        $list->assertJsonPath('badges.0.name', 'Festival crew')
            ->assertJsonPath('badges.0.awards_count', 1)
            ->assertJsonCount(1, 'badges.0.awards')
            ->assertJsonPath('badges.1.awards_count', 10)
            ->assertJsonCount(8, 'badges.1.awards')
            ->assertJsonPath('badges.1.awards.0.student.name', 'Student 10');

        $all = $this->getJson("/api/manager/badges/{$month->id}/awards")->assertOk()->assertJsonCount(10, 'data');
        $this->assertSame('Student 1', $all->json('data.9.student.name'));
    }

    public function test_the_student_sees_the_schools_badge_as_new_and_can_pin_it(): void
    {
        $award = $this->badge()->awards()->create(['user_id' => $this->ana->id, 'note' => 'Great energy', 'awarded_by' => $this->manager->id, 'awarded_at' => now()]);

        $res = $this->actingAs($this->ana)->getJson('/api/student/achievements')->assertOk();

        $res->assertJsonPath('school.0', [
            'id' => $award->id, 'badge_id' => $award->school_badge_id, 'name' => 'Student of the month',
            'description' => 'For the one who lifts the class', 'icon' => 'star', 'tone' => 'peach', 'note' => 'Great energy', 'awarded_on' => '2027-01-18',
        ]);
        $this->assertContains(['ref' => 'school:'.$award->id, 'step' => 0], $res->json('unseen'));
        // Eleven classes danced: steps 1 and 10, eight weeks in a row (4 and 8), two full months, and the school's badge.
        $res->assertJsonPath('total', 7);

        $this->putJson('/api/student/achievements/preferences', ['pinned' => ['school:'.$award->id, 'classes']])
            ->assertOk()->assertJsonPath('pinned', ['school:'.$award->id, 'classes']);
        $this->postJson('/api/student/achievements/seen')->assertNoContent();
        $this->getJson('/api/student/achievements')->assertJsonPath('unseen', []);
    }

    public function test_managers_see_a_students_badges_and_two_figures(): void
    {
        $this->ana->forceFill(['hide_achievements' => true])->save();
        User::factory()->create(['name' => 'New, no classes']);

        $this->actingAs($this->manager)->getJson("/api/manager/students/{$this->ana->id}/achievements")->assertOk()
            ->assertJsonPath('enabled', true)->assertJsonPath('hidden', true)
            ->assertJsonPath('run.current', 11)->assertJsonPath('unseen', []);
        $this->getJson("/api/manager/students/{$this->manager->id}/achievements")->assertNotFound();

        // Everyone is checked on the way: Ana and Beto are on a run; their full December was earned within 30 days.
        $this->getJson('/api/manager/badges')->assertOk()
            ->assertJsonPath('figures', ['enabled' => true, 'students' => 3, 'earned_lately' => 2, 'on_a_run' => 2]);

        Setting::current()->update(['achievements_enabled' => false]);
        $this->getJson('/api/manager/badges')->assertJsonPath('figures.enabled', false);
        $this->getJson("/api/manager/students/{$this->ana->id}/achievements")->assertExactJson(['enabled' => false]);
    }

    public function test_only_managers(): void
    {
        $badge = $this->badge();
        $this->actingAs($this->ana);

        $this->getJson('/api/manager/badges')->assertForbidden();
        $this->postJson("/api/manager/badges/{$badge->id}/awards", ['student_ids' => [$this->ana->id]])->assertForbidden();
        $this->getJson("/api/manager/students/{$this->beto->id}/achievements")->assertForbidden();
    }

    public function test_a_message_that_is_too_long_is_called_what_the_form_calls_it(): void
    {
        $this->actingAs($this->manager)->withHeader('Accept-Language', 'de')
            ->postJson("/api/manager/badges/{$this->badge()->id}/awards", ['student_ids' => [$this->ana->id], 'note' => str_repeat('x', 201)])
            ->assertUnprocessable()->assertJsonPath('errors.note.0', fn (string $said) => str_contains($said, 'Nachricht'));
    }
}
