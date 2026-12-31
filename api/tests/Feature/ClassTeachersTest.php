<?php

namespace Tests\Feature;

use App\Mail\ScheduleChanged;
use App\Mail\TeacherForClass;
use App\Models\User;
use App\Support\Mail\Outbox;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\Support\SmallSchoolTestCase;

/**
 * Who teaches a weekly class changes for good. Lucy teaches Lindy hop, on
 * Tuesdays at 19:00; Marc teaches nothing. Today is Monday 11 January.
 */
class ClassTeachersTest extends SmallSchoolTestCase
{
    private User $lucy;

    private User $marc;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->lucy = User::factory()->teacher()->create(['name' => 'Lucy', 'teacher_scope' => 'assigned']);
        $this->marc = User::factory()->teacher()->create(['name' => 'Marc', 'teacher_scope' => 'assigned']);
        $this->lindy->teachers()->attach($this->lucy);
        $this->enrol($this->ana, 'follower');
        $this->actingAs($this->manager);
    }

    /**
     * @param  list<User>  $teachers
     * @param  array<string, mixed>  $more
     */
    private function teachers(array $teachers, array $more = ['notify' => true]): TestResponse
    {
        return $this->putJson("/api/manager/classes/{$this->lindy->id}", $more + ['teacher_ids' => array_map(fn (User $t) => $t->id, $teachers)])->assertOk();
    }

    private function later(string $time): void
    {
        CarbonImmutable::setTestNow($time);
        app(Outbox::class)->send();
    }

    public function test_the_new_teacher_and_the_one_who_leaves_are_told_and_nobody_else(): void
    {
        $this->teachers([$this->marc])->assertJsonPath('emails', ['sent' => 0, 'teachers' => 2, 'mail_configured' => true]);

        Mail::assertSentCount(2);
        Mail::assertSent(TeacherForClass::class, fn (TeacherForClass $m) => $m->hasTo($this->marc->email) && $m->teaching
            && str_contains($m->render(), 'Tuesday, 19:00–20:00 (Big)') && str_contains($m->render(), 'Tuesday 12 January, 19:00'));
        Mail::assertSent(TeacherForClass::class, fn (TeacherForClass $m) => $m->hasTo($this->lucy->email) && ! $m->teaching
            && str_contains($m->render(), 'you no longer teach it every week'));

        // As it was: nothing to say.
        $this->teachers([$this->marc])->assertJsonPath('emails', null);
        Mail::assertSentCount(2);
    }

    public function test_nobody_is_told_unless_asked_or_when_the_class_is_off(): void
    {
        $this->teachers([$this->marc], [])->assertJsonPath('emails', null);
        $this->teachers([$this->lucy], ['active' => false, 'notify' => true, 'confirm' => true])->assertJsonPath('emails', null);
        Mail::assertNothingSent();
    }

    public function test_with_a_new_hour_a_new_teacher_gets_one_email_that_says_it_all(): void
    {
        $this->teachers([$this->lucy, $this->marc], ['starts_at' => '20:30', 'from' => '2027-02-01', 'notify' => true])
            ->assertJsonPath('emails', ['sent' => 1, 'teachers' => 2, 'mail_configured' => true]);

        Mail::assertSent(ScheduleChanged::class, 2);
        Mail::assertSent(ScheduleChanged::class, fn (ScheduleChanged $m) => $m->hasTo($this->lucy->email));
        Mail::assertSent(TeacherForClass::class, 1);
        Mail::assertSent(TeacherForClass::class, fn (TeacherForClass $m) => $m->hasTo($this->marc->email)
            && str_contains($m->render(), 'from 1 February, Tuesday, 20:30–21:30 (Big)'));
    }

    public function test_a_change_of_mind_waits_and_is_not_told_if_it_changes_back(): void
    {
        $this->teachers([$this->lucy, $this->marc]);
        Mail::assertSent(TeacherForClass::class, 1);
        $this->teachers([$this->lucy]);
        $this->teachers([$this->lucy, $this->marc])->assertJsonPath('emails.teachers', 0);
        $this->later('2027-01-11 10:11:00');
        Mail::assertSent(TeacherForClass::class, 1);

        $this->teachers([$this->lucy]);
        // Back in the class without a word: the email has nothing left to say, and the next time is news.
        $this->teachers([$this->lucy, $this->marc], []);
        $this->later('2027-01-11 10:30:00');
        Mail::assertSent(TeacherForClass::class, 1);
        $this->teachers([$this->lucy]);
        Mail::assertSent(TeacherForClass::class, 2);
    }
}
