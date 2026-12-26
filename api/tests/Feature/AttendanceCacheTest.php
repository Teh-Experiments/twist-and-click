<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Term statistics are kept between visits and counted again as soon as
 * something they count from changes. Lindy hop on Tuesdays, January 2027;
 * today is Monday the 18th, so two classes were held.
 */
class AttendanceCacheTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $fran;

    private DanceClass $lindy;

    private Term $january;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-01 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $lindy = Discipline::query()->create(['name' => 'Lindy hop', 'partnered' => true]);
        $this->lindy = $this->makeClass();
        $this->january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        app(SessionScheduler::class)->syncAll();
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');

        $this->fran = User::factory()->create(['name' => 'Fran']);
        Enrolment::query()->create(['user_id' => $this->fran->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->january->id, 'role' => 'follower']);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function stats(): array
    {
        return $this->actingAs($this->manager)->getJson("/api/manager/stats?term_id={$this->january->id}")->assertOk()->json();
    }

    private function held(string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('date', $date)->firstOrFail();
    }

    public function test_figures_are_kept_until_something_changes(): void
    {
        $this->assertSame(0, $this->stats()['totals']['absences']);

        DB::enableQueryLog();
        $again = $this->stats();
        // The roster's read of the absences of the classes held.
        $absenceReads = collect(DB::getQueryLog())->filter(fn (array $q) => str_contains($q['query'], 'absences') && str_contains($q['query'], 'class_session_id'));
        DB::disableQueryLog();
        $this->assertSame(0, $again['totals']['absences']);
        $this->assertCount(0, $absenceReads);

        Absence::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->held('2027-01-12')->id, 'noticed_at' => now()]);
        $this->assertSame(1, $this->stats()['totals']['absences']);
    }

    public function test_class_figures_are_kept_too_and_names_stay_fresh(): void
    {
        $url = "/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->january->id}";
        $this->actingAs($this->manager)->getJson($url)->assertOk()->assertJsonPath('totals.absences', 0);

        DB::enableQueryLog();
        $this->getJson($url)->assertOk();
        $absenceReads = collect(DB::getQueryLog())->filter(fn (array $q) => str_contains($q['query'], 'absences') && str_contains($q['query'], 'class_session_id'));
        DB::disableQueryLog();
        $this->assertCount(0, $absenceReads);

        Absence::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->held('2027-01-12')->id, 'noticed_at' => now()]);
        $this->fran->update(['name' => 'Francisca']);
        $this->getJson($url)->assertOk()
            ->assertJsonPath('totals.absences', 1)
            ->assertJsonPath('students.0.name', 'Francisca')
            ->assertJsonPath('students.0.absences', 1);
    }

    public function test_names_are_always_fresh(): void
    {
        $this->assertSame('Fran', $this->stats()['students'][0]['name']);

        $this->fran->update(['name' => 'Francisca']);

        $this->assertSame('Francisca', $this->stats()['students'][0]['name']);
    }

    public function test_a_class_that_starts_is_counted(): void
    {
        $this->assertSame(2, $this->stats()['sessions_held']);

        // 19:00 in Madrid is 18:00 UTC.
        CarbonImmutable::setTestNow('2027-01-19 17:59:00');
        $this->assertSame(2, $this->stats()['sessions_held']);

        CarbonImmutable::setTestNow('2027-01-19 18:00:00');
        $this->assertSame(3, $this->stats()['sessions_held']);
    }
}
