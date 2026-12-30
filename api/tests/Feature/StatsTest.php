<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Term statistics. Today is Monday 2027-01-18, so the Lindy class (Tuesdays)
 * and the Solo class (Thursdays) have each been held twice in January.
 */
class StatsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    public function test_ranks_classes_by_attendance_and_breaks_down_absences(): void
    {
        // Sessions are generated from today on, so build the term on its first day.
        CarbonImmutable::setTestNow('2027-01-01 10:00:00');
        $this->makeSchool();
        $manager = User::factory()->manager()->create();
        $december = $this->makeTerm('December', '2026-12-01', '2026-12-31');
        $january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        $lindyTue = $this->makeClass();
        $soloThu = $this->makeClass('Solo jazz', 'Open', 4, partnered: false);
        app(SessionScheduler::class)->syncAll();
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');

        $enrol = function (DanceClass $class, ?string $role, Term $term, string $name) {
            $user = User::factory()->create(['name' => $name]);
            Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $class->id, 'term_id' => $term->id, 'role' => $role]);

            return $user;
        };
        $leo = $enrol($lindyTue, 'leader', $january, 'Leo');
        $enrol($lindyTue, 'leader', $january, 'Luis');
        $fran = $enrol($lindyTue, 'follower', $january, 'Fran');
        $enrol($lindyTue, 'follower', $january, 'Flor');
        $sol = $enrol($soloThu, null, $january, 'Sol');
        $enrol($soloThu, null, $january, 'Sara');
        $enrol($soloThu, null, $january, 'Sam');
        $enrol($lindyTue, 'leader', $december, 'Old');

        $session = fn (DanceClass $c, string $date) => $this->sessionOn($date, $c);
        $absent = fn (User $u, ClassSession $s, bool $late) => Absence::query()->create(['user_id' => $u->id, 'class_session_id' => $s->id, 'noticed_at' => now(), 'late' => $late]);
        $absent($fran, $session($lindyTue, '2027-01-05'), false);
        $absent($fran, $session($lindyTue, '2027-01-12'), true);
        $absent($leo, $session($lindyTue, '2027-01-12'), false);
        $absent($sol, $session($soloThu, '2027-01-07'), false);
        $absent($sol, $session($soloThu, '2027-01-21'), false); // not held yet: ignored
        // Someone covered the missing follower on the 5th.
        SpotClaim::query()->create(['user_id' => $sol->id, 'class_session_id' => $session($lindyTue, '2027-01-05')->id, 'role' => 'follower', 'claimed_at' => now()]);

        $res = $this->actingAs($manager)->getJson("/api/manager/stats?term_id={$january->id}")->assertOk();

        $res->assertJsonPath('sessions_held', 4)
            ->assertJsonPath('totals', ['expected' => 14, 'absences' => 4, 'in_time' => 3, 'late' => 1, 'attendance' => 0.7143])
            ->assertJsonPath('spots', ['offered' => 1, 'taken' => 1])
            // Lowest attendance first: Lindy 5 of 8, then Solo 5 of 6.
            ->assertJsonPath('classes.*.class.id', [$lindyTue->id, $soloThu->id])
            ->assertJsonPath('classes.0.attendance', 0.625)
            ->assertJsonPath('classes.0.sessions', 2)
            ->assertJsonPath('classes.0.late', 1)
            ->assertJsonPath('classes.0.claimed', 1)
            ->assertJsonPath('classes.0.balance', ['avg_leaders' => 1.5, 'avg_followers' => 1.5, 'unbalanced_sessions' => 0])
            ->assertJsonPath('classes.1.attendance', 0.8333)
            ->assertJsonPath('classes.1.balance', null)
            ->assertJsonMissingPath('slots')
            ->assertJsonPath('students.0.name', 'Fran')
            ->assertJsonPath('students.0.absences', 2)
            ->assertJsonPath('students.0.late', 1)
            ->assertJsonPath('students.0.sessions', 2)
            ->assertJsonPath('students.0.attendance', 0)
            // Everyone expected at a class held is listed, with their attendance, not only who missed one.
            ->assertJsonPath('students.*.name', ['Fran', 'Leo', 'Sol', 'Flor', 'Luis', 'Sam', 'Sara'])
            ->assertJsonPath('students.1.attendance', 0.5)
            ->assertJsonPath('students.3.attendance', 1)
            // Week of 4 Jan: Lindy 4 expected, 1 absent; Solo 3 expected, 1 absent. Week of 11 Jan: 4/2 and 3/0.
            ->assertJsonPath('weeks.*.week', ['2027-01-04', '2027-01-11'])
            ->assertJsonPath('weeks.0.expected', 7)
            ->assertJsonPath('weeks.0.absences', 2)
            ->assertJsonPath('weeks.1.sessions', 2)
            ->assertJsonPath('weeks.1.attendance', 0.7143)
            // The open spot Sol took on the 5th counts in its week.
            ->assertJsonPath('weeks.*.spots', [1, 0])
            ->assertJsonPath('enrolments.terms.*.name', ['December', 'January'])
            ->assertJsonPath("enrolments.rows.0.counts.{$december->id}", 1)
            ->assertJsonPath("enrolments.rows.0.counts.{$january->id}", 4)
            // Roles in the term being looked at, for partner classes only.
            ->assertJsonPath('enrolments.rows.0.roles', ['leader' => 2, 'follower' => 2, 'both' => 0])
            ->assertJsonPath('enrolments.rows.1.roles', null);

        // Without a term it uses the current one.
        $this->getJson('/api/manager/stats')->assertJsonPath('term.name', 'January');
    }

    public function test_a_school_without_terms_has_no_statistics_and_no_goals(): void
    {
        $this->makeSchool();
        $class = $this->makeClass();
        $this->actingAs(User::factory()->manager()->create());
        $this->getJson('/api/manager/stats')->assertNotFound();
        $this->getJson('/api/manager/stats/classes/'.$class->id)->assertNotFound();
        $this->actingAs(User::factory()->create())->putJson('/api/student/goal', ['classes' => 5, 'term_id' => 1])
            ->assertUnprocessable()->assertJsonPath('message', __('students.no_term'));
    }
}
