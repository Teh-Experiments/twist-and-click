<?php

namespace Tests\Feature;

use App\Mail\ScheduleChanged;
use App\Models\Absence;
use App\Models\ClassScheduleChange;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\TeacherAbsence;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\RemovalImpact;
use App\Support\Schedule\ScheduleChangeNotices;
use App\Support\Schedule\ScheduleChanges;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/**
 * A weekly class that changes its day, time or room from a date to come.
 * Today is Monday 11 January 2027; Lindy hop is on Tuesdays at 19:00 in the
 * big room, and Ana is in it.
 */
class ScheduleChangesTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    private Room $small;

    protected function setUp(): void
    {
        parent::setUp();
        $this->small = Room::query()->create(['name' => 'Small']);
        $this->enrol($this->ana, 'follower');
        $this->actingAs($this->manager);
    }

    /** @param  array<string, mixed>  $changes */
    private function change(array $changes, ?DanceClass $class = null): TestResponse
    {
        $class ??= $this->lindy;

        return $this->putJson("/api/manager/classes/{$class->id}", $changes + $class->fresh()->only([
            'discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes',
        ]));
    }

    /** @return list<string> "2027-01-12 19:00 Big" for each date of the class, in school time. */
    private function held(?DanceClass $class = null): array
    {
        return ClassSession::query()->where('dance_class_id', ($class ?? $this->lindy)->id)->orderBy('date')->get()
            ->map(fn (ClassSession $s) => $s->date->toDateString().' '.$s->starts_at->setTimezone('Europe/Madrid')->format('H:i').' '.$s->place()->name)
            ->all();
    }

    public function test_the_change_holds_from_the_date_and_the_dates_before_it_stay(): void
    {
        $this->change(['weekday' => 4, 'starts_at' => '20:30', 'room_id' => $this->small->id, 'from' => '2027-02-01'])->assertOk()
            ->assertJsonPath('data.weekday', 2)
            ->assertJsonPath('data.starts_at', '19:00')
            ->assertJsonPath('data.schedule_change.from_date', '2027-02-01')
            ->assertJsonPath('data.schedule_change.weekday', 4)
            ->assertJsonPath('data.schedule_change.room.name', 'Small')
            ->assertJsonPath('emails', null);

        $expected = [
            '2027-01-05 19:00 Big', '2027-01-12 19:00 Big', '2027-01-19 19:00 Big', '2027-01-26 19:00 Big',
            '2027-02-04 20:30 Small', '2027-02-11 20:30 Small', '2027-02-18 20:30 Small', '2027-02-25 20:30 Small',
        ];
        $this->assertSame($expected, $this->held());
        // The calendar shows each date in its room.
        $sessions = collect($this->getJson('/api/manager/sessions?from=2027-01-25&to=2027-02-07')->assertOk()->json('data'));
        $this->assertSame(['Big', 'Small'], $sessions->where('class.id', $this->lindy->id)->pluck('class.room.name')->all());
        // Something else about the class does not touch the change.
        $this->change(['teacher_name' => 'Marta', 'from' => '2027-01-20'])->assertOk()->assertJsonPath('data.schedule_change.from_date', '2027-02-01');

        // Ana sees what is coming in her classes.
        $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()
            ->assertJsonPath('current.0.change.from_date', '2027-02-01')
            ->assertJsonPath('current.0.change.room.name', 'Small');
        $this->getJson("/api/student/classes/{$this->lindy->id}")->assertOk()->assertJsonPath('change.starts_at', '20:30');

        // The day comes: the class takes the new times, and the old dates keep their room.
        CarbonImmutable::setTestNow('2027-02-01 10:00:00');
        app(ScheduleChanges::class)->applyDueOnce();
        $class = $this->lindy->fresh();
        $this->assertSame([4, '20:30', $this->small->id], [$class->weekday, $class->starts_at, $class->room_id]);
        $this->assertDatabaseCount('class_schedule_changes', 0);
        app(SessionScheduler::class)->syncAll();
        $this->assertSame($expected, $this->held());
    }

    public function test_a_change_from_today_keeps_the_room_of_past_dates(): void
    {
        $this->change(['room_id' => $this->small->id])->assertOk()->assertJsonPath('data.schedule_change', null);

        $this->assertSame(['2027-01-05 19:00 Big', '2027-01-12 19:00 Small'], array_slice($this->held(), 0, 2));
    }

    public function test_a_room_needed_by_a_change_to_come_stays(): void
    {
        $this->change(['room_id' => $this->small->id, 'from' => '2027-02-01'])->assertOk();
        $this->deleteJson("/api/manager/rooms/{$this->small->id}")->assertStatus(422);

        $this->deleteJson("/api/manager/classes/{$this->lindy->id}/schedule-change")->assertOk();
        $this->deleteJson("/api/manager/rooms/{$this->small->id}")->assertSuccessful();
    }

    public function test_the_date_cannot_be_in_the_past(): void
    {
        $this->change(['weekday' => 4, 'from' => '2027-01-10'])->assertJsonValidationErrors('from');
    }

    public function test_a_change_that_has_not_arrived_can_be_replaced_or_taken_back(): void
    {
        $this->change(['starts_at' => '20:00', 'from' => '2027-02-01'])->assertOk();
        $this->change(['starts_at' => '21:00', 'from' => '2027-02-08'])->assertOk();
        $this->assertSame(1, ClassScheduleChange::query()->count());
        $this->assertContains('2027-02-02 19:00 Big', $this->held());
        $this->assertContains('2027-02-09 21:00 Big', $this->held());

        $this->deleteJson("/api/manager/classes/{$this->lindy->id}/schedule-change")->assertOk()->assertJsonPath('data.schedule_change', null);
        $this->assertContains('2027-02-09 19:00 Big', $this->held());
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}/schedule-change")->assertNotFound();
    }

    public function test_only_the_dates_after_the_change_are_asked_about(): void
    {
        $session = $this->sessionOn('2027-01-19');
        Absence::query()->create(['user_id' => $this->ana->id, 'class_session_id' => $session->id, 'noticed_at' => now()]);
        $this->change(['weekday' => 4, 'starts_at' => '21:00', 'from' => '2027-02-01'])->assertOk();
        $this->assertDatabaseCount('absences', 1);

        $this->change(['weekday' => 4, 'starts_at' => '21:00'])->assertStatus(409)->assertJsonPath('impact.absences', 1);
    }

    public function test_classes_only_clash_while_both_are_on(): void
    {
        // Balboa is on Thursdays at 19:00 in the big room; from February it moves to Fridays.
        $this->change(['weekday' => 4])->assertJsonValidationErrors('room_id');
        $this->change(['weekday' => 5, 'from' => '2027-02-01'], $this->balboa)->assertOk();
        $this->change(['weekday' => 4, 'from' => '2027-01-20'])->assertJsonValidationErrors('room_id');
        $this->change(['weekday' => 4, 'from' => '2027-02-01'])->assertOk();
        // Taking Balboa's change back would put both in the room.
        $this->deleteJson("/api/manager/classes/{$this->balboa->id}/schedule-change")->assertJsonValidationErrors('room_id');

        // Ana can join Balboa: the two are never on at the same time.
        $this->postJson('/api/manager/enrolments', [
            'user_id' => $this->ana->id, 'term_id' => $this->term->id, 'dance_class_id' => $this->balboa->id, 'role' => 'follower',
        ])->assertCreated();
    }

    public function test_a_new_class_can_start_on_a_later_date(): void
    {
        $data = $this->lindy->only(['discipline_id', 'level_id', 'duration_minutes']) + ['room_id' => $this->small->id, 'weekday' => 1, 'starts_at' => '18:00'];
        $class = DanceClass::query()->findOrFail($this->postJson('/api/manager/classes', $data + ['from' => '2027-02-09'])
            ->assertCreated()->assertJsonPath('data.starts_on', '2027-02-09')->json('data.id'));
        $this->assertSame(['2027-02-15 18:00 Small', '2027-02-22 18:00 Small'], $this->held($class));

        // Before it starts there is nothing to keep: the date is its first day.
        $this->change(['starts_at' => '18:30', 'from' => '2027-02-22'], $class)->assertOk()
            ->assertJsonPath('data.starts_on', '2027-02-22')->assertJsonPath('data.schedule_change', null);
        $this->assertSame(['2027-02-22 18:30 Small'], $this->held($class));
    }

    public function test_the_students_it_reaches_are_told_when_asked(): void
    {
        $this->enrol($this->ben, 'leader', $this->balboa);
        $this->getJson("/api/manager/classes/{$this->lindy->id}/reach?from=2027-02-01")->assertOk()->assertJsonPath('students', 1);
        $this->getJson("/api/manager/classes/{$this->lindy->id}/reach?from=2027-03-01")->assertOk()->assertJsonPath('students', 0);

        $this->change(['weekday' => 4, 'starts_at' => '20:30', 'from' => '2027-02-01', 'notify' => true])->assertOk();
        $this->assertSame([$this->ana->id], OutboxMessage::query()->where('kind', 'schedule_change')->pluck('user_id')->all());

        // Nothing about when or where: nobody is written to.
        $this->change(['teacher_name' => 'Marta', 'notify' => true])->assertOk()->assertJsonPath('emails', null);
        // Taking it back can be told too.
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}/schedule-change", ['notify' => true])->assertOk();
        $this->assertSame(2, OutboxMessage::query()->where('kind', 'schedule_change')->count());
    }

    public function test_the_email_says_what_changes_and_from_when(): void
    {
        $this->change(['weekday' => 4, 'starts_at' => '20:30', 'room_id' => $this->small->id, 'from' => '2027-02-01'])->assertOk();
        $class = $this->lindy->fresh();
        $before = ScheduleChangeNotices::times($class);
        $mail = (new ScheduleChanged($class, $before, ScheduleChangeNotices::times($class->scheduleChange), '2027-02-04'))->locale('es');

        $mail->assertHasSubject('Cambio en Lindy hop Beginners desde el 4 de febrero');
        $mail->assertSeeInText('martes, 19:00–20:00 (Big)');
        $mail->assertSeeInText('jueves, 20:30–21:30 (Small)');
        $mail->assertSeeInText('vuelve a avisar');
        $start = new ScheduleChanged($class, null, $before, '2027-02-02');
        $start->assertDontSeeInText('Before:');
        $start->assertSeeInText('starts on Tuesday');
    }

    public function test_moving_a_class_to_another_day_asks_about_dates_changed_on_their_own_and_tells_who_was_told_of_them(): void
    {
        Mail::fake();
        // The students know that the class of the 19th is at 21:00.
        $this->putJson('/api/manager/sessions/'.$this->sessionOn('2027-01-19')->id.'/times', ['starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $this->small->id])->assertOk();
        // Another hour for the class keeps that date: nothing to ask.
        $this->change(['starts_at' => '19:30'])->assertOk();
        $this->assertContains('2027-01-19 21:00 Small', $this->held());

        $this->change(['weekday' => 1, 'from' => '2027-01-12', 'notify' => true])->assertStatus(409)
            ->assertJsonPath('confirm_required', true)->assertJsonPath('impact.changed', 1)
            ->assertJsonPath('message', 'A date with its own time, room or teacher is removed: Tuesday 19 January.');
        $this->assertContains('2027-01-19 21:00 Small', $this->held());

        $this->change(['weekday' => 1, 'from' => '2027-01-12', 'notify' => true, 'confirm' => true])->assertOk();
        // The first Monday is the 18th, so there is no class on the 12th either.
        Mail::assertSent(ScheduleChanged::class, fn (ScheduleChanged $m) => $m->hasTo('ana@example.com') && $m->off === ['2027-01-12', '2027-01-19']);
    }

    public function test_a_new_day_says_which_teachers_could_not_teach_the_old_dates_and_tells_them_so(): void
    {
        Mail::fake();
        $lucy = User::factory()->teacher()->create(['name' => 'Lucy', 'locale' => 'en']);
        $this->lindy->teachers()->attach($lucy);
        foreach (['2027-01-19', '2027-02-02'] as $day) {
            TeacherAbsence::query()->create(['class_session_id' => $this->sessionOn($day)->id, 'user_id' => $lucy->id]);
        }
        // Another hour keeps the dates, and what she said about them.
        $this->change(['starts_at' => '19:30'])->assertOk();

        $this->change(['weekday' => 1, 'notify' => true])->assertStatus(409)->assertJsonPath('message',
            "A teacher had said they can't teach on a date that goes: Lucy (Tuesday 19 January and Tuesday 2 February). That no longer counts, so ask them about the new day.");
        // Not when she no longer teaches it, nor about dates that go with no other day in their place.
        $asks = fn (array $changes, ?array $teachers = null) => app(RemovalImpact::class)->ofSaving($this->lindy->fresh()->fill($changes), $teachers);
        $this->assertNotNull($asks(['weekday' => 1]));
        $this->assertNull($asks(['weekday' => 1], []));
        $this->assertNull($asks(['starts_on' => '2027-02-15']));

        $this->change(['weekday' => 1, 'notify' => true, 'confirm' => true])->assertOk();
        $says = fn (string $email, string $there, string $not) => fn (ScheduleChanged $m) => $m->hasTo($email)
            && str_contains($text = html_entity_decode($m->render(), ENT_QUOTES), $there) && ! str_contains($text, $not);
        Mail::assertSent(ScheduleChanged::class, $says($lucy->email, "you can't teach on one of the dates", 'recovery'));
        Mail::assertSent(ScheduleChanged::class, $says('ana@example.com', 'neither does the recovery', "can't teach"));
    }

    public function test_the_next_term_shows_the_day_the_class_will_have_by_then(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        $this->enrol($this->ana, 'follower', $this->lindy, $spring);
        $this->change(['weekday' => 5, 'starts_at' => '21:00', 'room_id' => $this->small->id, 'from' => '2027-02-22'])->assertOk();
        $of = fn (Term $term) => collect($this->getJson("/api/manager/terms/{$term->id}/enrolments")->assertOk()->json('classes'));

        $this->assertSame(['2 19:00 Big', '5 21:00 Small'], array_map(function (Term $term) use ($of) {
            $class = $of($term)->firstWhere('id', $this->lindy->id);

            return "{$class['weekday']} {$class['starts_at']} {$class['room']['name']}";
        }, [$this->term, $spring]));
        // In the order of that term's week.
        $this->assertSame([3, 4, 5], $of($spring)->pluck('weekday')->all());

        $mine = collect($this->getJson("/api/manager/students/{$this->ana->id}")->json('data.enrolments'))->pluck('class.weekday', 'term.name')->all();
        $this->assertSame(['Spring' => 5, 'Winter' => 2], collect($mine)->sortKeys()->all());
        // One that comes later in the term is not what it starts with.
        $this->change(['weekday' => 5, 'from' => '2027-03-15'])->assertOk();
        $this->assertSame(2, $of($spring)->firstWhere('id', $this->lindy->id)['weekday']);
    }

    public function test_after_todays_class_the_change_starts_with_the_next_one(): void
    {
        Mail::fake();
        CarbonImmutable::setTestNow('2027-01-12 20:30:00');
        $this->change(['weekday' => 5, 'notify' => true])->assertOk();
        // Not today's, which was held on its old day; nor is it a date less.
        Mail::assertSent(ScheduleChanged::class, fn (ScheduleChanged $m) => $m->firstDate === '2027-01-15' && $m->off === []);

        // Out of term there are no dates to look at: a Friday, and today's hour has gone by.
        CarbonImmutable::setTestNow('2027-03-05 20:30:00');
        $lucy = User::factory()->teacher()->create();
        $this->lindy->teachers()->attach($lucy);
        $this->change(['starts_at' => '19:30', 'notify' => true])->assertOk();
        Mail::assertSent(ScheduleChanged::class, fn (ScheduleChanged $m) => $m->hasTo($lucy->email) && $m->firstDate === '2027-03-12');
    }

    public function test_a_past_term_keeps_the_day_time_and_room_the_class_had(): void
    {
        $next = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->ana, 'follower', term: $next);
        CarbonImmutable::setTestNow('2027-03-01 10:00:00');
        $this->change(['weekday' => 4, 'starts_at' => '20:30', 'room_id' => $this->small->id])->assertOk();

        $was = ['weekday' => 2, 'starts_at' => '19:00', 'room' => 'Big'];
        $is = ['weekday' => 4, 'starts_at' => '20:30', 'room' => 'Small'];
        $times = fn (array $class) => ['weekday' => $class['weekday'], 'starts_at' => $class['starts_at'], 'room' => $class['room']['name']];

        $classes = collect($this->getJson("/api/manager/students/{$this->ana->id}")->assertOk()->json('data.enrolments'))->keyBy('term_id');
        $this->assertSame([$was, $is], [$times($classes[$this->term->id]['class']), $times($classes[$next->id]['class'])]);
        $rows = collect($this->getJson("/api/manager/stats?term_id={$this->term->id}")->assertOk()->json('classes'));
        $this->assertSame($was, $times($rows->firstWhere('class.id', $this->lindy->id)['class']));
        foreach ([[$this->term, $was], [$next, $is]] as [$term, $expected]) {
            $this->assertSame($expected, $times($this->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$term->id}")->assertOk()->json('class')));
        }
    }

    public function test_the_change_arrives_on_its_day_while_people_use_the_app(): void
    {
        $this->change(['starts_at' => '20:30', 'room_id' => $this->small->id, 'from' => '2027-01-19'])->assertOk();
        CarbonImmutable::setTestNow('2027-01-19 08:00:00');
        // Any page of someone logged in: no scheduled task is needed.
        $this->actingAs($this->ana)->getJson('/api/events')->assertOk();
        $this->app->terminate();
        $class = $this->lindy->fresh();
        $this->assertSame(['20:30', $this->small->id, null], [$class->starts_at, $class->room_id, $class->scheduleChange]);
    }

    public function test_a_date_moved_on_its_own_says_nothing_of_the_others_in_a_past_term(): void
    {
        // The last one of the term was held earlier, in the small room.
        $this->putJson('/api/manager/sessions/'.$this->sessionOn('2027-02-23')->id.'/times', ['starts_at' => '17:00', 'duration_minutes' => 90, 'room_id' => $this->small->id])->assertOk();
        $this->assertSame('17:00', $this->sessionOn('2027-02-23')->own_starts_at);
        CarbonImmutable::setTestNow('2027-03-08 10:00:00');
        $this->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->term->id}")->assertOk()
            ->assertJsonPath('class.starts_at', '19:00')->assertJsonPath('class.room.name', 'Big');
    }

    public function test_a_class_saved_by_two_managers_is_the_last_one_whole(): void
    {
        $save = fn (array $changes) => $this->change($changes)->assertOk();
        $this->someoneElseFirst('settings', fn () => $save(['room_id' => $this->small->id]));

        // The room of the first one does not stay with the length of the second.
        $save(['duration_minutes' => 90]);
        $saved = DanceClass::query()->findOrFail($this->lindy->id);
        $this->assertSame([$this->lindy->room_id, 90], [$saved->room_id, $saved->duration_minutes]);
    }
}
