<?php

namespace Tests\Feature;

use App\Mail\CoveringForSchool;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\StudentPause;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\HandCover;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\TermStats;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * A manager fills a missing role by hand. Today is Monday 2027-01-04; the
 * class is Lindy hop Intermediate on Tuesdays at 19:00 with two followers
 * and no leader, a day and a half before its notice deadline.
 */
class HandCoverTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private Term $winter;

    /** @var array<string, DanceClass> */
    private array $classes = [];

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->manager = User::factory()->manager()->create();
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->classes = [
            'target' => $this->makeClass(level: 'Intermediate', position: 2),
            'advanced' => $this->makeClass(level: 'Advanced', weekday: 3, at: '20:00', position: 3),
            'beginners' => $this->makeClass(weekday: 4),
            'solo' => $this->makeClass('Solo jazz', 'Open', at: '19:30', partnered: false, room: 'Small'),
        ];
        app(SessionScheduler::class)->syncAll();
        $this->tuesday = $this->on('target', '2027-01-05');
        $this->student('Fay', 'target', 'follower');
        $this->student('Flo', 'target', 'follower');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function on(string $class, string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $this->classes[$class]->id)->where('date', $date)->firstOrFail();
    }

    private function student(string $name, ?string $class = null, ?string $role = null): User
    {
        $user = User::factory()->create(['name' => $name]);
        if ($class) {
            Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $this->classes[$class]->id, 'term_id' => $this->winter->id, 'role' => $role]);
        }

        return $user;
    }

    private function add(User $student, array $extra = [])
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$this->tuesday->id}/cover", ['user_id' => $student->id] + $extra);
    }

    public function test_the_list_starts_with_who_fits_and_says_why_the_rest_do_not(): void
    {
        $this->student('Zoe', 'advanced', 'leader');
        $this->student('Ada', 'advanced', 'follower');
        $this->student('Ben', 'beginners', 'both');
        $this->student('Cai');
        $this->student('Dan', 'solo');
        $paused = $this->student('Eve', 'advanced', 'leader');
        StudentPause::query()->create(['user_id' => $paused->id, 'starts_on' => '2027-01-01', 'ends_on' => '2027-01-20']);
        User::factory()->create(['name' => 'Gone', 'active' => false]);

        $data = $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->tuesday->id}/cover")->assertOk()->json('data');

        $this->assertSame(['role' => 'leader', 'count' => 2], $data['missing']);
        $this->assertSame([
            ['Zoe', 'good', []],
            ['Ada', 'other', ['other_role']],
            ['Ben', 'other', ['lower_level']],
            ['Cai', 'other', ['new_style']],
            ['Dan', 'unavailable', ['busy']],
            ['Eve', 'unavailable', ['paused']],
        ], array_map(fn ($s) => [$s['name'], $s['fit'], $s['reasons']], $data['students']));
        $this->assertSame(['Advanced', ['leader']], [$data['students'][0]['level'], $data['students'][0]['roles']]);
        $this->assertSame(['follower', 'leader'], $data['students'][2]['roles']);
    }

    public function test_nobody_is_added_to_a_date_cancelled_since_and_it_says_why(): void
    {
        $this->tuesday->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->add($this->student('Zoe', 'advanced', 'leader'))->assertUnprocessable()->assertJsonPath('message', __('spots.hand_cancelled'));
    }

    public function test_what_a_student_danced_in_an_earlier_term_counts_as_not_now(): void
    {
        $autumn = $this->makeTerm('Autumn', '2026-10-01', '2026-12-20', 'quarterly');
        $old = $this->student('Old');
        Enrolment::query()->create(['user_id' => $old->id, 'dance_class_id' => $this->classes['advanced']->id, 'term_id' => $autumn->id, 'role' => 'leader']);

        $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->tuesday->id}/cover")
            ->assertJsonPath('data.students.0.name', 'Old')
            ->assertJsonPath('data.students.0.level', 'Advanced')
            ->assertJsonPath('data.students.0.reasons', ['not_now']);
    }

    public function test_a_place_is_filled_before_the_deadline_with_spots_blocked_and_by_anyone_who_can_come(): void
    {
        Setting::query()->firstOrFail()->update(['open_spots_enabled' => false]);
        $this->tuesday->update(['open_spots_blocked' => true]);
        $cai = $this->student('Cai');

        $this->add($cai, ['notify' => true])->assertCreated()->assertJsonPath('data.role', 'leader')->assertJsonPath('emails.mail_configured', false);
        $message = OutboxMessage::query()->where('kind', 'covering')->firstOrFail();
        $this->assertSame($cai->id, $message->user_id);

        $detail = $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->json('data');
        $this->assertSame(['role' => 'leader', 'count' => 1], $detail['counts']['missing']);
        $this->assertTrue($detail['covering'][0]['by_school']);
        $this->actingAs($cai)->getJson('/api/student/spots')->assertJsonPath('mine.0.by_school', true);

        // They can give it back, and taking it again themselves is their own doing.
        $this->deleteJson("/api/student/sessions/{$this->tuesday->id}/spot")->assertNoContent();
        $this->add($cai)->assertCreated()->assertJsonPath('emails', null);
        $this->assertSame(1, SpotClaim::query()->count());
    }

    public function test_the_email_says_role_class_and_room(): void
    {
        $mail = new CoveringForSchool($this->tuesday->load(['danceClass.discipline', 'danceClass.level', 'danceClass.room']), 'leader');
        $mail->locale('en');
        $mail->assertSeeInHtml('leader');
        $mail->assertSeeInHtml('Lindy hop');
        $mail->assertSeeInHtml('Big');
        $mail->assertHasSubject($mail->envelope()->subject);
    }

    public function test_who_cannot_be_there_is_refused(): void
    {
        $dan = $this->student('Dan', 'solo');
        $this->add($dan)->assertStatus(422)->assertJsonPath('message', 'Dan has another class at that time.');
        Absence::query()->create(['user_id' => $dan->id, 'class_session_id' => $this->on('solo', '2027-01-05')->id, 'noticed_at' => now(), 'late' => false]);
        $this->add($dan)->assertCreated();
        $this->add($dan)->assertStatus(422)->assertJsonPath('message', 'Dan is already on the list of this class.');

        $eve = $this->student('Eve');
        StudentPause::query()->create(['user_id' => $eve->id, 'starts_on' => '2027-01-01', 'ends_on' => null]);
        $this->add($eve)->assertStatus(422)->assertJsonPath('message', 'Eve is on a pause that day.');
        $this->add(User::factory()->create(['active' => false]))->assertStatus(422);
        $this->add(User::factory()->teacher()->create())->assertStatus(422);
        $this->add(User::query()->where('name', 'Fay')->firstOrFail())->assertStatus(422);
    }

    public function test_nobody_is_added_once_it_is_balanced_cancelled_or_over(): void
    {
        $none = 'This class is not missing anyone any more: leaders and followers match, or it is over.';
        $this->add($this->student('A'))->assertCreated();
        $this->add($this->student('B'))->assertCreated();
        $this->add($this->student('C'))->assertStatus(422)->assertJsonPath('message', $none);
        $this->getJson("/api/manager/sessions/{$this->tuesday->id}/cover")->assertJsonPath('data', ['missing' => null, 'students' => []]);

        SpotClaim::query()->delete();
        CarbonImmutable::setTestNow('2027-01-05 18:30:00');
        $this->add($this->student('D'))->assertCreated();
        CarbonImmutable::setTestNow('2027-01-05 19:00:01');
        $this->add($this->student('E'))->assertStatus(422);
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->tuesday->update(['status' => 'cancelled']);
        $this->add($this->student('F'))->assertStatus(422);
    }

    public function test_the_statistics_count_a_place_filled_by_hand_where_spots_are_blocked(): void
    {
        $this->tuesday->update(['open_spots_blocked' => true]);
        $this->add($this->student('Cai'))->assertCreated();
        CarbonImmutable::setTestNow('2027-01-06 10:00:00');
        $this->assertSame(['offered' => 1, 'taken' => 1], app(TermStats::class)->of($this->winter)['spots']);
    }

    public function test_only_managers_can(): void
    {
        $cai = $this->student('Cai');
        $this->actingAs($cai)->postJson("/api/manager/sessions/{$this->tuesday->id}/cover", ['user_id' => $cai->id])->assertForbidden();
    }

    public function test_nobody_is_expected_in_two_classes_at_the_same_time(): void
    {
        // Dan is in Solo jazz at 19:30, says he can't come, and covers Lindy hop at 19:00.
        $dan = $this->student('Dan', 'solo');
        $this->actingAs($dan)->postJson("/api/student/sessions/{$this->on('solo', '2027-01-05')->id}/absence")->assertCreated();
        $this->add($dan)->assertCreated();
        $this->actingAs($dan)->deleteJson("/api/student/sessions/{$this->on('solo', '2027-01-05')->id}/absence")
            ->assertUnprocessable()->assertJsonPath('message', __('absences.has_spot', ['class' => 'Lindy hop Intermediate']));
        // Dates of an enrolment they gave notice for can still be corrected.
        $solo = Enrolment::query()->where('user_id', $dan->id)->sole();
        $this->actingAs($this->manager)->putJson("/api/manager/enrolments/{$solo->id}", ['ends_on' => '2027-01-20'])->assertOk();

        // Someone who covers is not enrolled in another class at that hour.
        $this->on('target', '2027-01-05');
        $eve = $this->student('Eve');
        $this->add($eve)->assertCreated();
        $enrol = ['user_id' => $eve->id, 'dance_class_id' => $this->classes['solo']->id, 'term_id' => $this->winter->id];
        $res = $this->postJson('/api/manager/enrolments', $enrol)->assertJsonValidationErrors('dance_class_id');
        $this->assertStringContainsString('5 January', $res->json('errors.dance_class_id.0'));
        SpotClaim::query()->where('user_id', $eve->id)->update(['released_at' => now()]);
        $this->postJson('/api/manager/enrolments', $enrol)->assertCreated();
    }

    public function test_someone_deactivated_a_moment_ago_is_not_added(): void
    {
        $student = $this->student('Late', null, null);
        // Read by the page's request while another manager deactivates them.
        User::query()->whereKey($student->id)->update(['active' => false]);
        $this->expectExceptionObject(new HttpException(422, __('spots.hand_inactive')));
        app(HandCover::class)->add($this->tuesday, $student, User::factory()->manager()->create());
    }

    public function test_taking_a_spot_waits_for_another_change_of_the_same_student(): void
    {
        $locked = [];
        DB::listen(function ($query) use (&$locked) {
            if (preg_match('/from ["`](users|class_sessions)["`] where ["`][a-z_".`]*id["`] (in|=)/', $query->sql, $m)) {
                $locked[] = $m[1];
            }
        });
        $zoe = $this->student('Zoe', 'advanced', 'leader');
        $locked = [];
        app(HandCover::class)->add($this->tuesday, $zoe, $this->manager);
        $this->assertSame('users', $locked[0]);
    }
}
