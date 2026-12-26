<?php

namespace Tests\Feature;

use App\Enums\TeacherScope;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Notifications\StudentInvitation;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Teacher accounts: managed in School > Teachers, assigned to classes, and
 * what they see and do. Today is Monday 2027-01-04; Lindy is on Tuesdays at
 * 19:00 Madrid (18:00 UTC), Balboa on Wednesdays at 20:00 (19:00 UTC).
 */
class TeacherTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $ana;

    private User $lola;

    private Term $winter;

    private DanceClass $lindy;

    private DanceClass $balboa;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->manager = User::factory()->manager()->create();
        $this->ana = User::factory()->teacher()->create(['name' => 'Ana']);
        $this->lola = User::factory()->create(['name' => 'Lola', 'email' => 'lola@example.com']);

        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->lindy = $this->makeClass();
        $this->balboa = $this->makeClass(weekday: 3, at: '20:00', more: ['teacher_name' => 'Jorge']);
        $this->lindy->teachers()->attach($this->ana);
        app(SessionScheduler::class)->syncAll();
        Enrolment::query()->create(['user_id' => $this->lola->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->winter->id, 'role' => 'follower']);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function sessionOf(DanceClass $class, string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('date', $date)->firstOrFail();
    }

    public function test_managers_add_teachers_who_take_over_an_old_name(): void
    {
        Notification::fake();

        $this->actingAs($this->manager)->getJson('/api/manager/teachers')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Ana')
            ->assertJsonPath('data.0.classes.0.id', $this->lindy->id)
            ->assertJsonPath('old_names', [['name' => 'Jorge', 'classes' => 1]]);

        $this->postJson('/api/manager/teachers', [
            'name' => 'Jorge', 'email' => 'jorge@example.com', 'teacher_scope' => 'all', 'from_name' => 'Jorge',
        ])->assertCreated()
            ->assertJsonPath('data.teacher_scope', 'all')
            ->assertJsonPath('data.classes.0.id', $this->balboa->id)
            ->assertJsonPath('invitation_sent', true);

        $jorge = User::query()->where('email', 'jorge@example.com')->firstOrFail();
        $this->assertSame('teacher', $jorge->role->value);
        $this->assertNull($this->balboa->fresh()->teacher_name);
        Notification::assertSentTo($jorge, StudentInvitation::class);
        $this->getJson('/api/manager/teachers')->assertJsonPath('old_names', []);
        // The calendar shows the account's name where the old one was.
        $this->getJson('/api/manager/sessions?from=2027-01-06&to=2027-01-06')
            ->assertJsonPath('data.0.class.teacher_name', 'Jorge')
            ->assertJsonPath('data.0.class.teachers.0.id', $jorge->id);

        $this->putJson("/api/manager/teachers/{$jorge->id}", [
            'name' => 'Jorge P.', 'email' => 'jorge@example.com', 'teacher_scope' => 'assigned', 'active' => false,
        ])->assertOk()->assertJsonPath('data.active', false)->assertJsonPath('data.teacher_scope', 'assigned');
        $this->postJson("/api/manager/teachers/{$jorge->id}/invite")->assertStatus(422);
        // Students and managers are not teachers.
        $this->putJson("/api/manager/teachers/{$this->lola->id}", ['name' => 'X', 'email' => 'x@example.com', 'teacher_scope' => 'all'])->assertNotFound();
        $this->postJson('/api/manager/teachers', ['name' => 'Y', 'email' => 'y@example.com', 'teacher_scope' => 'everything'])
            ->assertJsonValidationErrors('teacher_scope');
    }

    public function test_classes_are_given_teacher_accounts_which_replace_the_old_name(): void
    {
        $payload = [
            'discipline_id' => $this->balboa->discipline_id, 'level_id' => $this->balboa->level_id, 'room_id' => $this->balboa->room_id,
            'weekday' => 3, 'starts_at' => '20:00', 'duration_minutes' => 60, 'teacher_name' => 'Jorge',
        ];
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->balboa->id}", $payload + ['teacher_ids' => [$this->ana->id]])
            ->assertOk()
            ->assertJsonPath('data.teacher_name', null)
            ->assertJsonPath('data.teachers', [['id' => $this->ana->id, 'name' => 'Ana']]);

        $this->putJson("/api/manager/classes/{$this->balboa->id}", $payload + ['teacher_ids' => [$this->lola->id]])
            ->assertJsonValidationErrors('teacher_ids.0');
        // Without teacher_ids the assignment stays as it is.
        $this->putJson("/api/manager/classes/{$this->balboa->id}", ['teacher_name' => null] + $payload)->assertOk()->assertJsonCount(1, 'data.teachers');
        $this->getJson('/api/manager/classes')->assertJsonPath('1.teachers.0.name', 'Ana');
    }

    public function test_teachers_see_only_their_classes_unless_they_see_all(): void
    {
        $this->actingAs($this->ana)->getJson('/api/teacher/sessions?from=2027-01-04&to=2027-01-10')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.date', '2027-01-05')
            ->assertJsonPath('data.0.mine', true)
            ->assertJsonPath('data.0.class.teacher_name', 'Ana')
            ->assertJsonPath('data.0.counts.coming', 1)
            ->assertJsonPath('scope', 'assigned');
        $this->getJson('/api/teacher/sessions/'.$this->sessionOf($this->balboa, '2027-01-06')->id)->assertNotFound();

        $this->ana->update(['teacher_scope' => TeacherScope::All]);
        $this->getJson('/api/teacher/sessions?from=2027-01-04&to=2027-01-10')
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.mine', false);

        $detail = $this->getJson('/api/teacher/sessions/'.$this->sessionOf($this->lindy, '2027-01-05')->id)
            ->assertOk()
            ->assertJsonPath('data.students.0.name', 'Lola')
            ->assertJsonPath('data.next_id', $this->sessionOf($this->lindy, '2027-01-12')->id)
            ->json('data.students.0');
        // Names and roles only: no contact details.
        $this->assertArrayNotHasKey('email', $detail);

        // The manager pages stay closed.
        $this->getJson('/api/manager/sessions?from=2027-01-04&to=2027-01-10')->assertForbidden();
        $this->getJson('/api/student/sessions?from=2027-01-04&to=2027-01-10')->assertForbidden();
    }

    public function test_teachers_mark_who_did_not_come_once_the_class_started(): void
    {
        $tuesday = $this->sessionOf($this->lindy, '2027-01-05');
        $this->actingAs($this->ana)->postJson("/api/teacher/sessions/{$tuesday->id}/no-shows", ['user_id' => $this->lola->id])
            ->assertStatus(422)
            ->assertJsonPath('message', __('absences.not_started'));

        CarbonImmutable::setTestNow('2027-01-05 18:20:00');
        $this->postJson("/api/teacher/sessions/{$tuesday->id}/no-shows", ['user_id' => $this->lola->id])
            ->assertCreated()
            ->assertJsonPath('data.late', true);
        $absence = Absence::query()->firstOrFail();
        $this->assertSame($this->ana->id, $absence->recorded_by);
        $this->getJson("/api/teacher/sessions/{$tuesday->id}")
            ->assertJsonPath('data.students.0.absence.no_show', true)
            ->assertJsonPath('data.counts.coming.total', 0);
        // No recovery for a class missed without notice.
        $this->actingAs($this->manager)->getJson("/api/manager/students/{$this->lola->id}/absences")->assertJsonPath('recoveries', 0);

        $this->actingAs($this->ana)->deleteJson("/api/teacher/absences/{$absence->id}")->assertNoContent();
        $this->assertSame(0, Absence::query()->count());

        // Not on a date they don't see, and never someone outside the class.
        $wednesday = $this->sessionOf($this->balboa, '2027-01-06');
        CarbonImmutable::setTestNow('2027-01-06 19:30:00');
        $this->postJson("/api/teacher/sessions/{$wednesday->id}/no-shows", ['user_id' => $this->lola->id])->assertNotFound();
        $this->ana->update(['teacher_scope' => TeacherScope::All]);
        $this->postJson("/api/teacher/sessions/{$wednesday->id}/no-shows", ['user_id' => $this->lola->id])
            ->assertStatus(422)
            ->assertJsonPath('message', __('absences.not_enrolled'));
    }

    public function test_teachers_cannot_remove_a_notice_the_student_gave(): void
    {
        $tuesday = $this->sessionOf($this->lindy, '2027-01-05');
        $this->actingAs($this->lola)->postJson("/api/student/sessions/{$tuesday->id}/absence")->assertCreated();
        $absence = Absence::query()->firstOrFail();

        CarbonImmutable::setTestNow('2027-01-05 19:00:00');
        $this->actingAs($this->ana)->deleteJson("/api/teacher/absences/{$absence->id}")
            ->assertStatus(422)
            ->assertJsonPath('message', __('absences.not_a_no_show'));
        $this->getJson("/api/teacher/sessions/{$tuesday->id}")->assertJsonPath('data.students.0.absence.no_show', false);
    }

    public function test_every_calendar_loads_at_most_two_months_at_once(): void
    {
        $calendars = [
            [$this->manager, '/api/manager/sessions'],
            [$this->ana, '/api/teacher/sessions'],
            [$this->lola, '/api/student/sessions'],
        ];
        foreach ($calendars as [$user, $url]) {
            $this->actingAs($user)->getJson("$url?from=2027-01-01&to=2027-03-04")->assertOk();
            $this->getJson("$url?from=2027-01-01&to=2027-03-05")
                ->assertJsonValidationErrors(['to' => __('school.range_too_long')]);
            $this->getJson("$url?from=2027-01-01&to=2027-3-05")->assertJsonValidationErrors('to');
        }
    }

    public function test_teacher_invitations_say_what_the_account_is_for(): void
    {
        $mail = (new StudentInvitation('token'))->toMail($this->ana);

        $this->assertSame([__('invitation.intro_teacher', ['school' => 'Swing'])], $mail->introLines);
    }
}
