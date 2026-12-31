<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Statistics for one weekly class, for one student, and the ranking of who takes open spots.
 * Today is Monday 2027-01-18: the Tuesday class has been held on the 5th and 12th.
 */
class StatsByClassTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private DanceClass $lindy;

    private Term $january;

    private Term $december;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-01 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->december = $this->makeTerm('December', '2026-12-01', '2026-12-31');
        $this->january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        $this->lindy = $this->makeClass();
        app(SessionScheduler::class)->syncAll();
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
    }

    private function enrol(string $name, string $role, array $span = []): User
    {
        $user = User::factory()->create(['name' => $name]);
        Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->january->id, 'role' => $role] + $span);

        return $user;
    }

    private function on(string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('date', $date)->firstOrFail();
    }

    private function claim(User $user, ClassSession $session, array $extra = []): void
    {
        SpotClaim::query()->create(['user_id' => $user->id, 'class_session_id' => $session->id, 'role' => 'follower', 'claimed_at' => now()] + $extra);
    }

    public function test_one_class_session_by_session_and_student_by_student(): void
    {
        $this->enrol('Leo', 'leader');
        $this->enrol('Luis', 'leader', ['ends_on' => '2027-01-06']);
        $fran = $this->enrol('Fran', 'follower');
        $this->enrol('Flor', 'follower', ['starts_on' => '2027-01-10']);
        $sol = User::factory()->create(['name' => 'Sol']);
        Absence::query()->create(['user_id' => $fran->id, 'class_session_id' => $this->on('2027-01-05')->id, 'noticed_at' => now(), 'late' => false]);
        Absence::query()->create(['user_id' => $fran->id, 'class_session_id' => $this->on('2027-01-12')->id, 'noticed_at' => now(), 'late' => true]);
        $this->claim($sol, $this->on('2027-01-05'));
        $this->on('2027-01-26')->update(['status' => SessionStatus::Cancelled, 'cancel_reason' => 'manual']);

        $res = $this->actingAs($this->manager)
            ->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->january->id}")
            ->assertOk()
            ->assertJsonPath('term.name', 'January')
            ->assertJsonPath('class.weekday', 2)
            ->assertJsonPath('enrolled', 3)
            ->assertJsonPath('sessions_planned', 3)
            ->assertJsonPath('sessions_cancelled', 1)
            ->assertJsonPath('totals', [
                'sessions' => 2, 'expected' => 6, 'absences' => 2, 'in_time' => 1, 'late' => 1, 'attendance' => 0.6667,
                'spots_offered' => 2, 'spots_taken' => 1, 'unbalanced' => 1,
            ]);

        // The 5th: Leo and Luis lead, Sol covers a follower spot, one follower is still missing.
        $res->assertJsonPath('sessions.0.date', '2027-01-05')
            ->assertJsonPath('sessions.0.expected', 3)
            ->assertJsonPath('sessions.0.coming', 3)
            ->assertJsonPath('sessions.0.leaders', 2)
            ->assertJsonPath('sessions.0.followers', 1)
            ->assertJsonPath('sessions.0.spots_offered', 2)
            ->assertJsonPath('sessions.0.missing', ['role' => 'follower', 'count' => 1])
            ->assertJsonPath('sessions.1.late', 1)
            ->assertJsonPath('sessions.1.missing', null);

        $this->assertSame(['Fran', 'Flor', 'Leo', 'Luis'], array_column($res->json('students'), 'name'));
        $res->assertJsonPath('students.0.attendance', 0)
            ->assertJsonPath('students.0.late', 1)
            ->assertJsonPath('students.1.joined_on', '2027-01-10')
            ->assertJsonPath('students.1.sessions', 1)
            ->assertJsonPath('students.3.left_on', '2027-01-06')
            ->assertJsonPath('students.2.joined_on', null)
            ->assertJsonPath('coverers', [['user_id' => $sol->id, 'name' => 'Sol', 'deleted' => false, 'taken' => 1, 'leader' => 0, 'follower' => 1]]);
    }

    public function test_a_class_without_sessions_held_and_the_default_term(): void
    {
        $this->actingAs($this->manager)
            ->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->december->id}")
            ->assertOk()
            ->assertJsonPath('totals.sessions', 0)
            ->assertJsonPath('totals.attendance', null)
            ->assertJsonPath('students', []);

        // Without a term it shows the current one.
        $this->getJson("/api/manager/stats/classes/{$this->lindy->id}")->assertJsonPath('term.name', 'January');
        $student = User::factory()->create();
        $this->actingAs($student)->getJson("/api/manager/stats/classes/{$this->lindy->id}")->assertForbidden();
    }

    public function test_student_attendance_counts_the_open_spots_taken_in_the_term(): void
    {
        $ana = User::factory()->create(['name' => 'Ana']);
        $bea = User::factory()->create(['name' => 'Bea']);
        $old = ClassSession::query()->create([
            'dance_class_id' => $this->lindy->id, 'term_id' => $this->december->id, 'date' => '2026-12-29',
            'starts_at' => '2026-12-29 18:00:00', 'ends_at' => '2026-12-29 19:00:00',
        ]);
        $this->claim($bea, $old);
        $this->claim($bea, ClassSession::query()->create([
            'dance_class_id' => $this->lindy->id, 'term_id' => $this->december->id, 'date' => '2026-12-22',
            'starts_at' => '2026-12-22 18:00:00', 'ends_at' => '2026-12-22 19:00:00',
        ]));
        $this->claim($ana, $this->on('2027-01-05'));
        $this->claim($ana, $this->on('2027-01-12'));
        $this->claim($bea, $this->on('2027-01-12'), ['role' => 'leader']);
        $this->claim($ana, $this->on('2027-01-19')); // not held yet
        $this->claim($bea, $this->on('2027-01-05'), ['released_at' => now()]); // given back

        $res = $this->actingAs($this->manager)->getJson("/api/manager/stats?term_id={$this->january->id}")->assertOk();
        $students = collect($res->json('students'))->keyBy('name');
        // Spots in December, not yet held, or given back don't count.
        $this->assertSame(2, $students['Ana']['spots_taken']);
        $this->assertSame(1, $students['Bea']['spots_taken']);
        // Taking a spot doesn't make them expected anywhere.
        $this->assertSame(0, $students['Ana']['sessions']);
        $this->assertNull($students['Ana']['attendance']);
        $this->assertArrayNotHasKey('spot_takers', $res->json());
    }

    public function test_lists_every_student_who_took_a_spot_not_only_the_first_ten(): void
    {
        foreach (range(1, 12) as $i) {
            $this->claim(User::factory()->create(), $this->on('2027-01-05'));
        }

        $res = $this->actingAs($this->manager)->getJson("/api/manager/stats?term_id={$this->january->id}")->assertOk();
        $this->assertCount(12, $res->json('students'));
    }

    public function test_one_student_in_a_term_and_in_every_term(): void
    {
        Setting::current()->update(['max_absences_per_term' => 5]);
        $fran = $this->enrol('Fran', 'follower');
        $flor = $this->enrol('Flor', 'follower', ['starts_on' => '2027-01-10']);
        Absence::query()->create(['user_id' => $fran->id, 'class_session_id' => $this->on('2027-01-05')->id, 'noticed_at' => now(), 'late' => false]);
        Absence::query()->create(['user_id' => $fran->id, 'class_session_id' => $this->on('2027-01-12')->id, 'noticed_at' => now(), 'late' => true]);
        Absence::query()->create(['user_id' => $fran->id, 'class_session_id' => $this->on('2027-01-19')->id, 'noticed_at' => now(), 'late' => false]); // not held yet
        // In December Fran came to the one class held, and covered a spot.
        Enrolment::query()->create(['user_id' => $fran->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->december->id, 'role' => 'leader']);
        $held = fn (DanceClass $class, string $from, string $to) => ClassSession::query()->create([
            'dance_class_id' => $class->id, 'term_id' => $this->december->id, 'date' => '2026-12-22',
            'starts_at' => "2026-12-22 $from", 'ends_at' => "2026-12-22 $to",
        ]);
        $held($this->lindy, '16:00:00', '17:00:00');
        $later = $this->lindy->replicate()->fill(['starts_at' => '20:30']);
        $later->save();
        $december = $held($later, '18:00:00', '19:00:00');
        $this->claim($fran, $december);

        $res = $this->actingAs($this->manager)->getJson("/api/manager/stats/students/{$fran->id}?term={$this->january->id}")->assertOk();
        $res->assertJsonPath('term.name', 'January')
            ->assertJsonPath('student.name', 'Fran')
            ->assertJsonPath('totals', ['sessions' => 2, 'absences' => 2, 'in_time' => 1, 'late' => 1, 'attendance' => 0, 'spots_taken' => 0])
            ->assertJsonPath('classes.0.class.id', $this->lindy->id)
            ->assertJsonPath('classes.0.role', 'follower')
            ->assertJsonPath('classes.0.sessions', 2)
            ->assertJsonPath('weeks.*.week', ['2027-01-04', '2027-01-11'])
            ->assertJsonPath('spots', [])
            // The third notice, for a class not held yet, counts toward the limit.
            ->assertJsonPath('absence_limit.max', 5)
            ->assertJsonPath('absence_limit.used', 3);

        $all = $this->getJson("/api/manager/stats/students/{$fran->id}?term=all")->assertOk();
        $all->assertJsonPath('term', null)
            ->assertJsonPath('totals.sessions', 3)
            ->assertJsonPath('totals.attendance', 0.3333)
            ->assertJsonPath('totals.spots_taken', 1)
            // One row per class, with the role of the latest enrolment and every term.
            ->assertJsonPath('classes.0.role', 'follower')
            ->assertJsonPath('classes.0.terms', ['December', 'January'])
            ->assertJsonPath('spots.0.session_id', $december->id)
            ->assertJsonPath('spots.0.date', '2026-12-22')
            ->assertJsonPath('spots.0.start', '19:00')
            ->assertJsonPath('spots.0.role', 'follower')
            // The spot she covered shows in its week, beside her own attendance.
            ->assertJsonPath('weeks.*.week', ['2026-12-21', '2027-01-04', '2027-01-11'])
            ->assertJsonPath('weeks.*.spots', [1, 0, 0])
            ->assertJsonPath('absence_limit', null);

        // Joined on the 10th: only the 12th counts. Without a term it is the current one.
        $this->getJson("/api/manager/stats/students/{$flor->id}")->assertOk()
            ->assertJsonPath('term.name', 'January')
            ->assertJsonPath('totals.sessions', 1)
            ->assertJsonPath('totals.attendance', 1);

        // Someone with no classes, a manager, and a term that does not exist.
        $this->getJson('/api/manager/stats/students/'.User::factory()->create()->id)->assertOk()
            ->assertJsonPath('totals.sessions', 0)
            ->assertJsonPath('totals.attendance', null)
            ->assertJsonPath('classes', []);
        $this->getJson("/api/manager/stats/students/{$this->manager->id}")->assertNotFound();
        $this->getJson("/api/manager/stats/students/{$fran->id}?term=999")->assertNotFound();
        $this->actingAs($fran)->getJson("/api/manager/stats/students/{$fran->id}")->assertForbidden();
    }

    public function test_a_class_date_knows_the_dates_before_and_after_it(): void
    {
        $data = $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->on('2027-01-12')->id}")->assertOk()->json('data');
        $this->assertSame($this->on('2027-01-05')->id, $data['previous_id']);
        $this->assertSame($this->on('2027-01-19')->id, $data['next_id']);
        $first = $this->getJson("/api/manager/sessions/{$this->on('2027-01-05')->id}")->json('data');
        $this->assertNull($first['previous_id']);
    }
}
