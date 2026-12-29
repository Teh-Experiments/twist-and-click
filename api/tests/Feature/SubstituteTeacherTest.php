<?php

namespace Tests\Feature;

use App\Mail\ScheduleChanged;
use App\Mail\SessionCancelled;
use App\Mail\TeacherForDate;
use App\Models\ClassSession;
use App\Models\Room;
use App\Models\TeacherAbsence;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\Support\SomeoneElseFirst;

/**
 * Someone else teaches one date of a weekly class. Lucy teaches Lindy hop, on
 * Tuesdays at 19:00; Marc teaches nothing. Today is Monday 11 January.
 */
class SubstituteTeacherTest extends CouplesTestCase
{
    use SomeoneElseFirst;

    private User $lucy;

    private User $marc;

    private ClassSession $date;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->lucy = User::factory()->teacher()->create(['name' => 'Lucy', 'teacher_scope' => 'assigned']);
        $this->marc = User::factory()->teacher()->create(['name' => 'Marc', 'teacher_scope' => 'assigned']);
        $this->lindy->teachers()->attach($this->lucy);
        $this->enrol($this->ana, 'follower');
        $this->date = $this->sessionOn('2027-01-19');
    }

    /**
     * @param  list<User>  $teachers
     * @param  array<string, mixed>  $more
     */
    private function teach(array $teachers, array $more = []): TestResponse
    {
        return $this->actingAs($this->manager)->putJson("/api/manager/sessions/{$this->date->id}/teachers", $more + [
            'teacher_ids' => array_map(fn (User $t) => $t->id, $teachers),
        ]);
    }

    /** @return list<array{date: string, mine: bool}> the dates of the first three weeks a teacher sees */
    private function seenBy(User $teacher): array
    {
        $dates = $this->actingAs($teacher)->getJson('/api/teacher/sessions?from=2027-01-11&to=2027-01-31')->assertOk()->json('data');

        return array_map(fn (array $s) => ['date' => $s['date'], 'mine' => $s['mine']], $dates);
    }

    public function test_that_date_is_the_substitutes_and_the_other_weeks_stay(): void
    {
        $this->assertSame([], $this->seenBy($this->marc));
        $this->teach([$this->marc])->assertOk()
            ->assertJsonPath('data.class.teacher_name', 'Marc')
            ->assertJsonPath('data.own_teachers', ['usual' => 'Lucy', 'guest' => null])
            ->assertJsonPath('emails', null);

        $this->assertSame([['date' => '2027-01-19', 'mine' => true]], $this->seenBy($this->marc));
        // Lucy still sees it, as a date someone else teaches.
        $this->assertSame([true, false, true], array_column($this->seenBy($this->lucy), 'mine'));
        $seen = $this->actingAs($this->ana)->getJson('/api/student/sessions?from=2027-01-11&to=2027-01-31')->assertOk();
        $this->assertSame(['Lucy', 'Marc', 'Lucy'], $seen->json('data.*.class.teacher_name'));

        // Marc runs that class: who is coming, a no-show once it has started, and nothing on other dates.
        $this->actingAs($this->marc)->getJson("/api/teacher/sessions/{$this->date->id}")->assertOk()
            ->assertJsonPath('data.mine', true)->assertJsonPath('data.students.0.name', 'Ana')->assertJsonPath('data.next_id', null);
        $this->getJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-12')->id)->assertNotFound();
        CarbonImmutable::setTestNow('2027-01-19 18:10:00');
        $this->postJson("/api/teacher/sessions/{$this->date->id}/no-shows", ['user_id' => $this->ana->id])->assertCreated();
    }

    public function test_the_calendar_link_follows_whoever_teaches_it(): void
    {
        $uid = "UID:session-{$this->date->id}@";
        $feed = function (User $t): string {
            $t->forceFill(['calendar_token' => hash('sha256', $token = Str::random(40))])->save();

            return (string) $this->get("/api/calendar/$token.ics")->assertOk()->getContent();
        };
        $this->assertStringContainsString($uid, $feed($this->lucy));
        $this->teach([$this->marc])->assertOk();
        $this->assertStringContainsString($uid, $feed($this->marc));
        $this->assertSame(1, substr_count($feed($this->marc), 'UID:session-'));
        $this->assertStringNotContainsString($uid, $feed($this->lucy));
    }

    public function test_someone_without_an_account_and_the_way_back(): void
    {
        $this->teach([$this->lucy], ['teacher_name' => 'Zoe'])->assertOk()->assertJsonPath('data.class.teacher_name', 'Lucy, Zoe');
        $this->assertSame([true, true, true], array_column($this->seenBy($this->lucy), 'mine'));
        $this->teach([], ['teacher_name' => 'Zoe'])->assertOk()->assertJsonPath('data.class.teacher_name', 'Zoe')->assertJsonPath('data.own_teachers.guest', 'Zoe')->assertJsonPath('data.class.teachers', []);
        $this->assertSame([true, false, true], array_column($this->seenBy($this->lucy), 'mine'));

        foreach ([[], [$this->lucy]] as $usual) {
            $this->teach([$this->marc])->assertOk();
            $this->teach($usual)->assertOk()->assertJsonPath('data.own_teachers', null)->assertJsonPath('data.class.teacher_name', 'Lucy');
        }
        // In line with its class again, it follows it.
        $this->lindy->teachers()->sync([$this->marc->id]);
        $this->assertTrue($this->date->refresh()->isTaughtBy($this->marc));
    }

    public function test_only_the_teachers_it_changes_for_are_told(): void
    {
        $this->teach([$this->marc], ['notify' => true, 'note' => 'Lucy has a fever'])->assertOk()
            ->assertJsonPath('emails', ['teachers' => 2, 'mail_configured' => true]);
        app(Outbox::class)->send();
        Mail::assertSent(TeacherForDate::class, 2);
        Mail::assertSent(TeacherForDate::class, fn (TeacherForDate $m) => $m->hasTo($this->marc->email) && $m->teaching && $m->note === 'Lucy has a fever');
        Mail::assertSent(TeacherForDate::class, fn (TeacherForDate $m) => $m->hasTo($this->lucy->email) && ! $m->teaching);
        // Nothing changes: nobody is told.
        $this->teach([$this->marc], ['notify' => true])->assertOk()->assertJsonPath('emails.teachers', 0);

        // From then on, what happens to that date is for Marc, not Lucy.
        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$this->date->id}", ['status' => 'cancelled'])->assertOk()->assertJsonPath('emails.teachers', 1);
        app(Outbox::class)->send();
        Mail::assertSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($this->marc->email));
        Mail::assertNotSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($this->lucy->email));
        $this->teach([])->assertUnprocessable()->assertJsonPath('message', __('school.date_cancelled_teachers'));
    }

    public function test_a_new_day_of_the_weekly_class_reaches_the_substitute_too(): void
    {
        $this->teach([$this->marc])->assertOk();
        $save = fn (bool $confirm) => $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", [
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'room_id' => $this->lindy->room_id,
            'weekday' => 4, 'starts_at' => '21:00', 'duration_minutes' => 60, 'notify' => true, 'confirm' => $confirm,
        ]);
        // The date goes with its old weekday: the manager is asked first.
        $this->assertStringContainsString('19', $save(false)->assertConflict()->json('message'));
        $save(true)->assertOk()->assertJsonPath('emails.teachers', 2);
        app(Outbox::class)->send();
        Mail::assertSent(ScheduleChanged::class, fn (ScheduleChanged $m) => $m->hasTo($this->marc->email));
    }

    public function test_a_teacher_who_cannot_come_is_sorted_out_by_a_substitute(): void
    {
        $away = "/api/teacher/sessions/{$this->date->id}/away";
        $this->actingAs($this->lucy)->postJson($away)->assertCreated();
        $waiting = fn () => $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertOk()->json('attention.teachers_away.*.teacher');
        $this->assertSame(['Lucy'], $waiting());

        $this->teach([$this->marc])->assertOk();
        $this->assertSame([], $waiting());
        $this->getJson("/api/manager/sessions/{$this->date->id}")->assertJsonPath('data.teachers_away.0.name', 'Lucy')->assertJsonPath('data.teachers_away.0.replaced', true);
        $this->actingAs($this->lucy)->getJson("/api/teacher/sessions/{$this->date->id}")->assertJsonPath('data.my_absence.replaced', true);
        // It is no longer Lucy's to take back: that would bring nobody.
        $this->deleteJson($away)->assertNotFound();

        // Marc can't either.
        $this->actingAs($this->marc)->postJson($away)->assertCreated();
        $this->assertSame(['Marc'], $waiting());
        // Back to the usual teachers, Lucy's notice counts again.
        $this->teach([])->assertOk();
        $this->assertSame(['Lucy'], $waiting());
        $this->assertSame(2, TeacherAbsence::query()->count());
    }

    public function test_the_list_says_who_is_busy_or_cannot_come(): void
    {
        $room = Room::query()->create(['name' => 'Small']);
        $other = $this->lindy->replicate()->fill(['room_id' => $room->id, 'starts_at' => '19:30']);
        $other->save();
        $other->teachers()->attach($this->marc);
        app(SessionScheduler::class)->syncClass($other);
        User::factory()->teacher()->create(['name' => 'Gone', 'active' => false]);
        TeacherAbsence::query()->create(['class_session_id' => $this->date->id, 'user_id' => $this->lucy->id]);

        $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->date->id}/teachers")->assertOk()->assertExactJson(['data' => [
            ['id' => $this->lucy->id, 'name' => 'Lucy', 'busy' => null, 'away' => true],
            ['id' => $this->marc->id, 'name' => 'Marc', 'busy' => $other->title(), 'away' => false],
        ]]);
    }

    public function test_a_substitute_who_leaves_gives_the_dates_back(): void
    {
        $later = $this->sessionOn('2027-01-26');
        $this->actingAs($this->lucy)->postJson("/api/teacher/sessions/{$this->date->id}/away")->assertCreated();
        $this->teach([$this->marc])->assertOk();
        TeacherAbsence::query()->update(['handled_at' => CarbonImmutable::now()]); // marked as sorted out: Marc goes
        $this->putJson("/api/manager/sessions/{$later->id}/teachers", ['teacher_ids' => [$this->marc->id]])->assertOk();
        $this->getJson('/api/manager/teachers')->assertJsonPath('data.1.covers', ['2027-01-19', '2027-01-26']);

        $this->putJson("/api/manager/teachers/{$this->marc->id}", ['active' => false])->assertOk()->assertJsonPath('data.covers', []);

        // Lucy teaches both again. She can't on the 19th, so the school has to find someone; the other she is told about.
        $this->assertSame([true, true, true], array_column($this->seenBy($this->lucy), 'mine'));
        $waiting = $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->json('attention.teachers_away');
        $this->assertSame([['Lucy', '2027-01-19']], array_map(fn (array $a) => [$a['teacher'], $a['date']], $waiting));
        app(Outbox::class)->send();
        Mail::assertSent(TeacherForDate::class, 1);
        Mail::assertSent(TeacherForDate::class, fn (TeacherForDate $m) => $m->hasTo($this->lucy->email) && $m->teaching && $m->session->is($later));
    }

    public function test_a_cancelled_date_whose_substitute_leaves_is_to_be_sorted_out_if_it_is_back_on(): void
    {
        $this->actingAs($this->lucy)->postJson("/api/teacher/sessions/{$this->date->id}/away")->assertCreated();
        $this->teach([$this->marc])->assertOk();
        TeacherAbsence::query()->update(['handled_at' => CarbonImmutable::now()]);
        $this->date->update(['status' => 'cancelled']);
        $this->putJson("/api/manager/teachers/{$this->marc->id}", ['active' => false])->assertOk();
        $this->assertNull(TeacherAbsence::query()->sole()->handled_at);
    }

    public function test_someone_who_covers_with_others_leaves_it_to_them_and_keeps_what_they_taught(): void
    {
        $zoe = User::factory()->teacher()->create(['name' => 'Zoe']);
        $this->teach([$this->marc, $zoe])->assertOk();
        $this->sessionOn('2027-01-05')->ownTeachers()->attach($this->marc);

        $this->putJson("/api/manager/teachers/{$this->marc->id}", ['active' => false])->assertOk();

        $this->assertSame('Zoe', $this->date->refresh()->teacherLabel());
        $this->assertSame('Marc', $this->sessionOn('2027-01-05')->teacherLabel());
        Mail::assertNothingSent();
    }

    public function test_a_substitute_who_becomes_the_weekly_teacher_has_no_day_apart(): void
    {
        $this->teach([$this->marc])->assertOk();
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['teacher_ids' => [$this->marc->id], 'confirm' => true])->assertOk();
        $this->getJson("/api/manager/sessions/{$this->date->id}")->assertOk()->assertJsonPath('data.own_teachers', null);
        // With someone else, it still is a day apart.
        $this->teach([$this->lucy])->assertOk();
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['teacher_ids' => [$this->marc->id, $this->lucy->id], 'confirm' => true])->assertOk();
        $this->getJson("/api/manager/sessions/{$this->date->id}")->assertOk()->assertJsonPath('data.own_teachers.usual', 'Lucy, Marc');
    }

    public function test_someone_who_has_left_gets_no_date_from_an_old_page(): void
    {
        $this->marc->update(['active' => false]);
        $this->teach([$this->marc])->assertUnprocessable()->assertJsonPath('message', __('school.teacher_inactive'));
        // The usual teacher stays on the class: with someone else beside her, nothing is refused.
        $this->lucy->update(['active' => false]);
        $this->teach([$this->lucy], ['teacher_name' => 'Zoe'])->assertOk();
    }

    public function test_what_cannot_be_chosen(): void
    {
        $this->teach([$this->ana])->assertJsonValidationErrors('teacher_ids.0');
        $this->teach([], ['teacher_name' => 'www.example.com'])->assertJsonValidationErrors('teacher_name');
        $this->actingAs($this->lucy)->putJson("/api/manager/sessions/{$this->date->id}/teachers", ['teacher_ids' => []])->assertForbidden();
        CarbonImmutable::setTestNow('2027-01-19 18:10:00');
        $this->teach([$this->marc])->assertUnprocessable()->assertJsonPath('message', __('school.date_started_teachers'));
    }

    public function test_a_date_cancelled_meanwhile_gets_no_substitute(): void
    {
        $this->someoneElseFirst('settings', fn () => $this->date->update(['status' => 'cancelled']));
        $this->teach([$this->marc])->assertUnprocessable();
        $this->assertFalse($this->date->refresh()->hasOwnTeachers());
    }
}
