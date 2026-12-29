<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\RecoveryUse;
use App\Models\Room;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Demo\DemoSchool;
use App\Support\Demo\DemoSchoolHistory;
use App\Support\Progress\StudentLevels;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** The example school has a year behind it, so progress and badges have something to show. */
class DemoSchoolHistoryTest extends TestCase
{
    use RefreshDatabase;

    private User $student;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-11-18 10:00:00');
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $this->student = User::factory()->create(['email' => 'me@example.com']);
        app(DemoSchool::class)->build($this->student);
    }

    public function test_there_are_three_quarters_before_this_one_with_classes_held(): void
    {
        $this->assertSame(['ene – mar 2026', 'abr – jun 2026', 'jul – sep 2026', 'oct – dic 2026', 'ene – mar 2027'], Term::query()->orderBy('starts_on')->pluck('name')->all());

        $first = Term::query()->orderBy('starts_on')->first();
        $this->assertSame(2, $first->prices()->count());
        $this->assertSame(2, $first->classPrices()->count());
        $this->assertGreaterThan(80, ClassSession::query()->where('term_id', $first->id)->count());
    }

    public function test_the_school_grew_and_the_student_who_logs_in_was_there_all_along(): void
    {
        $perTerm = Term::query()->orderBy('starts_on')->get()
            ->map(fn (Term $t) => Enrolment::query()->where('term_id', $t->id)->distinct()->count('user_id'));

        $this->assertLessThan($perTerm[1], $perTerm[0]);
        $this->assertLessThan($perTerm[3], $perTerm[1]);
        // Renewals for the next quarter are under way: some are in it already, not all.
        $this->assertGreaterThan(0, $perTerm[4]);
        $this->assertLessThan($perTerm[3], $perTerm[4]);
        Term::query()->orderBy('starts_on')->take(4)->get()->each(
            fn (Term $t) => $this->assertTrue(Enrolment::query()->where('term_id', $t->id)->where('user_id', $this->student->id)->exists(), $t->name),
        );
        // They are in one level of each style and role now.
        $mine = Enrolment::query()->with('danceClass')->where('user_id', $this->student->id)->where('term_id', Term::query()->orderBy('starts_on')->skip(3)->first()->id)->get();
        $this->assertSame($mine->count(), $mine->unique(fn (Enrolment $e) => $e->danceClass->discipline_id.'-'.$e->role?->value)->count());
        // Nobody has two classes on one day in an earlier quarter.
        $double = Enrolment::query()->with('danceClass')->get()
            ->groupBy(fn (Enrolment $e) => $e->user_id.'-'.$e->term_id.'-'.$e->danceClass->weekday)
            ->filter(fn ($group, string $key) => $group->count() > 1 && $group->first()->term_id < 4);
        $this->assertCount(0, $double);
    }

    public function test_the_student_who_logs_in_has_progress_and_badges_to_look_at(): void
    {
        $held = ClassSession::query()->where('starts_at', '<', CarbonImmutable::now());
        $this->assertSame(0, Absence::query()->where('user_id', $this->student->id)->where('late', true)
            ->whereIn('class_session_id', $held->select('id'))->count());
        $this->assertSame(1, RecoveryUse::query()->where('user_id', $this->student->id)->where('note', DemoSchoolHistory::RECOVERY_NOTE)->count());

        $progress = $this->actingAs($this->student)->getJson('/api/student/progress?period=all')->assertOk();
        $this->assertGreaterThan(40, $progress->json('summary.danced'));

        $badges = $this->actingAs($this->student)->getJson('/api/student/achievements')->assertOk();
        $this->assertGreaterThan(10, $badges->json('total'));
        $this->assertGreaterThan(20, $badges->json('run.current'));
    }

    public function test_the_student_who_logs_in_has_two_roles_at_different_levels(): void
    {
        $styles = collect(app(StudentLevels::class)->for($this->student));
        $roles = $styles->pluck('roles')->first(fn (array $roles) => count($roles) === 2);

        // Far up in one role, and on the first level, only since this quarter, in the other.
        $this->assertNotNull($roles);
        $steps = collect($roles)->pluck('step')->sort()->values();
        $this->assertSame(1, $steps[0]);
        $this->assertGreaterThan(1, $steps[1]);
        $this->assertSame('2026-10-01', collect($roles)->firstWhere('step', 1)['since']);
    }

    public function test_the_school_comes_out_the_same_when_ids_do_not_start_at_1(): void
    {
        $before = $this->starClasses();
        app(DemoSchool::class)->remove();
        app(DemoSchool::class)->build($this->student->fresh() ?? User::factory()->create(['email' => 'me@example.com']));

        $this->assertGreaterThan(1, ClassSession::query()->min('id'));
        $this->assertSame($before, $this->starClasses());
    }

    /** @return list<string> */
    private function starClasses(): array
    {
        return Enrolment::query()->with(['danceClass.discipline', 'danceClass.level', 'term'])
            ->whereHas('user', fn ($q) => $q->where('email', 'me@example.com'))->get()
            ->map(fn (Enrolment $e) => $e->term->name.' '.$e->danceClass->discipline->name.' '.$e->danceClass->level->name.' '.$e->role?->value)
            ->sort()->values()->all();
    }

    public function test_removing_the_demo_takes_the_history_with_it(): void
    {
        app(DemoSchool::class)->remove();

        $this->assertSame(0, Term::query()->count());
        $this->assertSame(0, Enrolment::query()->count());
        $this->assertSame(0, RecoveryUse::query()->count());
    }

    public function test_a_style_a_class_of_the_school_was_held_in_stays(): void
    {
        $was = Discipline::query()->firstOrFail();
        $own = Discipline::query()->create(['name' => 'Our own', 'partnered' => true]);
        $level = $own->levels()->create(['name' => 'Open', 'position' => 1]);
        $term = Term::query()->create(['name' => 'Ours', 'starts_on' => '2030-01-01', 'ends_on' => '2030-03-31', 'period' => 'quarterly']);
        $class = DanceClass::query()->create(['discipline_id' => $own->id, 'level_id' => $level->id, 'room_id' => Room::query()->firstOrFail()->id,
            'weekday' => 1, 'starts_at' => '10:00', 'duration_minutes' => 60]);
        $held = $class->sessions()->create(['term_id' => $term->id, 'date' => '2030-01-07', 'starts_at' => '2030-01-07 10:00', 'ends_at' => '2030-01-07 11:00']);
        $held->forceFill(['kept_level_id' => $was->levels()->firstOrFail()->id])->save();

        app(DemoSchool::class)->remove();

        $this->assertSame([$was->name, 'Our own'], Discipline::query()->orderBy('id')->pluck('name')->all());
        $this->assertSame($was->name, $held->fresh()?->danceClass->discipline->name);
    }
}
