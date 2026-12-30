<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Mail\TeacherCannotTeach;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\TeacherAbsence;
use App\Models\User;
use App\Support\Mail\Outbox;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\Support\SmallSchoolTestCase;

/**
 * What a teacher tells the school before a class: that a student can't come,
 * or that they can't teach it. Lucy teaches Lindy hop, on Tuesdays at 19:00;
 * today is Monday 11 January.
 */
class TeacherAwayTest extends SmallSchoolTestCase
{
    private User $lucy;

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->lucy = User::factory()->teacher()->create(['name' => 'Lucy', 'teacher_scope' => 'all']);
        $this->lindy->teachers()->attach($this->lucy);
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->tuesday = $this->sessionOn('2027-01-12');
    }

    /** @return array<string, mixed> Ana on Lucy's page of the class */
    private function anaSeenBy(User $user, string $area): array
    {
        return collect($this->actingAs($user)->getJson("/api/{$area}/sessions/{$this->tuesday->id}")->assertOk()->json('data.students'))->firstWhere('name', 'Ana');
    }

    public function test_a_teacher_records_what_a_student_told_them_and_can_take_it_back(): void
    {
        $this->link($this->ana, $this->ben);
        $url = "/api/teacher/sessions/{$this->tuesday->id}/absences";
        $id = $this->actingAs($this->lucy)->postJson($url, ['user_id' => $this->ana->id])->assertCreated()->assertJsonPath('data.late', false)->json('data.id');
        $this->assertSame([true, false], [$this->anaSeenBy($this->lucy, 'teacher')['absence']['mine'], $this->anaSeenBy($this->lucy, 'teacher')['absence']['no_show']]);
        $this->assertFalse($this->anaSeenBy($this->manager, 'manager')['absence']['mine']);
        // In time, so it earns a recovery like the student's own.
        $this->actingAs($this->ana)->getJson('/api/student/absences')->assertJsonPath('recoveries', 1);
        $this->assertStringStartsWith("Ben: Ana can't come", $this->mails()[0]);

        $this->actingAs($this->lucy)->deleteJson("/api/teacher/absences/{$id}")->assertNoContent();
        $this->assertStringStartsWith('Ben: Ana can come', $this->mails()[1]);

        // The student's own notice, or a manager's, is not a teacher's to remove.
        $own = $this->actingAs($this->ana)->postJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertCreated()->json('data.id');
        $this->actingAs($this->lucy)->deleteJson("/api/teacher/absences/{$own}")->assertUnprocessable();
        Absence::query()->whereKey($own)->update(['recorded_by' => $this->manager->id]);
        $this->deleteJson("/api/teacher/absences/{$own}")->assertUnprocessable();
    }

    public function test_after_the_deadline_it_is_late_and_once_started_it_is_a_no_show(): void
    {
        CarbonImmutable::setTestNow('2027-01-12 16:00:00');
        $url = "/api/teacher/sessions/{$this->tuesday->id}/absences";
        $this->actingAs($this->lucy)->postJson($url, ['user_id' => $this->ana->id])->assertCreated()->assertJsonPath('data.late', true);
        CarbonImmutable::setTestNow('2027-01-12 18:05:00');
        $this->postJson($url, ['user_id' => $this->ben->id])->assertUnprocessable();
        $this->postJson("/api/teacher/sessions/{$this->tuesday->id}/no-shows", ['user_id' => $this->ben->id])->assertCreated();
        // Recorded before the class: once it has started it stays.
        $this->deleteJson('/api/teacher/absences/'.Absence::query()->where('user_id', $this->ana->id)->sole()->id)->assertUnprocessable();
    }

    public function test_a_teacher_who_cannot_teach_tells_the_managers_not_the_students(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $url = "/api/teacher/sessions/{$this->tuesday->id}/away";
        $this->actingAs($this->lucy)->postJson($url, ['note' => 'Fever. Marc could do it'])->assertCreated();
        $this->postJson($url)->assertUnprocessable();
        Mail::assertSent(TeacherCannotTeach::class, 1);
        Mail::assertSent(TeacherCannotTeach::class, fn (TeacherCannotTeach $m) => $m->hasTo($this->manager->email)
            && str_contains($m->render(), 'Marc could do it') && str_contains($m->render(), 'manager/sessions/'.$this->tuesday->id));

        $this->getJson("/api/teacher/sessions/{$this->tuesday->id}")->assertJsonPath('data.my_absence.note', 'Fever. Marc could do it');
        $this->assertTrue($this->getJson('/api/teacher/sessions?from=2027-01-12&to=2027-01-12')->json('data.0.away'));
        $this->assertStringNotContainsString('Fever', $this->actingAs($this->ana)->getJson('/api/student/sessions?from=2027-01-12&to=2027-01-12')->content());

        $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertJsonPath('attention.teachers_away', [[
            'session_id' => $this->tuesday->id, 'date' => '2027-01-12', 'start' => '19:00', 'class' => 'Lindy hop Beginners', 'teacher' => 'Lucy',
        ]]);
        $id = $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertJsonPath('data.teachers_away.0.handled', false)->json('data.teachers_away.0.id');
        $this->putJson("/api/manager/teacher-absences/{$id}", ['handled' => true])->assertOk()->assertJsonPath('data.handled', true);
        $this->getJson('/api/manager/dashboard')->assertJsonPath('attention.teachers_away', []);
        $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertJsonPath('data.teachers_away.0.handled', true);

        $this->actingAs($this->lucy)->deleteJson($url)->assertNoContent();
        Mail::assertSent(TeacherCannotTeach::class, 1);
        CarbonImmutable::setTestNow('2027-01-11 10:11:00');
        app(Outbox::class)->send();
        Mail::assertSent(TeacherCannotTeach::class, fn (TeacherCannotTeach $m) => $m->back && str_contains($m->render(), 'after all'));
        $this->assertSame(0, TeacherAbsence::query()->count());
        $this->deleteJson($url)->assertNotFound();
    }

    public function test_only_their_own_class_before_it_starts_and_while_it_goes_ahead(): void
    {
        $balboa = $this->sessionOn('2027-01-14', $this->balboa);
        // Lucy sees Balboa in the calendar, but does not teach it.
        $this->actingAs($this->lucy)->postJson("/api/teacher/sessions/{$balboa->id}/away")->assertNotFound();
        $this->postJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-05')->id.'/away')->assertUnprocessable();

        $this->postJson("/api/teacher/sessions/{$this->tuesday->id}/away")->assertCreated();
        // Cancelled, or no longer her class: nothing left to sort out.
        $this->tuesday->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->assertSame([], $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->json('attention.teachers_away'));
        // Nor can she teach it after all, and the news that she can't is of no use.
        $this->actingAs($this->lucy)->deleteJson("/api/teacher/sessions/{$this->tuesday->id}/away")->assertUnprocessable();
        $this->assertNull((new TeacherCannotTeach($this->tuesday, 'Lucy', null))->asItStands($this->manager));
        $this->actingAs($this->manager);
        $this->tuesday->update(['status' => 'scheduled', 'cancel_reason' => null]);
        $this->lindy->teachers()->detach();
        $this->assertSame([], $this->getJson('/api/manager/dashboard')->json('attention.teachers_away'));
        $this->assertSame([], $this->getJson("/api/manager/sessions/{$this->tuesday->id}")->json('data.teachers_away'));
    }

    public function test_changing_their_mind_over_and_over_is_one_email(): void
    {
        $url = "/api/teacher/sessions/{$this->tuesday->id}/away";
        $this->actingAs($this->lucy);
        for ($i = 0; $i < 6; $i++) {
            $this->postJson($url)->assertCreated();
            $this->deleteJson($url)->assertNoContent();
        }
        $this->postJson($url)->assertCreated();
        CarbonImmutable::setTestNow('2027-01-11 10:30:00');
        app(Outbox::class)->send();
        Mail::assertSent(TeacherCannotTeach::class, 1);
    }

    public function test_a_teacher_marks_nothing_on_a_cancelled_date(): void
    {
        $past = $this->sessionOn('2027-01-05');
        foreach ([$past, $this->tuesday] as $session) {
            $session->update(['status' => SessionStatus::Cancelled]);
        }
        $this->actingAs($this->lucy);
        $this->postJson("/api/teacher/sessions/$past->id/no-shows", ['user_id' => $this->ana->id])
            ->assertUnprocessable()->assertJsonPath('message', __('absences.cancelled'));
        $this->postJson("/api/teacher/sessions/{$this->tuesday->id}/away")
            ->assertUnprocessable()->assertJsonPath('message', __('absences.cancelled'));
    }
}
