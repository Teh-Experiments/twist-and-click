<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RenewalAnswer;
use App\Models\Room;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\Enrolments;
use App\Support\Schedule\SessionScheduler;
use App\Support\Stats\IncomeForecast;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** The guide from one term to the next. Winter ends on 28 February 2027 and Spring starts on 1 March. */
class TermChangeTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs($this->manager);
    }

    private function spring(): Term
    {
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();

        return $spring;
    }

    private function mark(User $student, ?bool $goingOn)
    {
        return $this->putJson("/api/manager/term-change/{$this->term->id}/students/{$student->id}", ['going_on' => $goingOn]);
    }

    private function attention(string $day): ?array
    {
        CarbonImmutable::setTestNow($day.' 10:00:00');

        return $this->getJson('/api/manager/dashboard')->assertOk()->json('attention.term_change');
    }

    public function test_it_lists_who_is_in_the_term_until_its_end_and_what_is_marked(): void
    {
        $this->enrol($this->eva, 'follower');
        $this->enrol($this->eva, null, $this->solo);
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $left = User::factory()->create(['name' => 'Left']);
        $this->enrol($left, 'leader')->update(['ends_on' => '2027-01-20']);
        $this->enrol(User::factory()->create(['active' => false]), 'leader');
        $this->solo->update(['active' => false]);
        $this->mark($this->ana, true)->assertOk()->assertExactJson(['going_on' => true]);
        $this->mark($this->ben, false)->assertOk();

        $res = $this->getJson('/api/manager/term-change')->assertOk()
            ->assertJsonPath('term.name', 'Winter')->assertJsonPath('next', null)->assertJsonPath('mail_configured', false);
        $rows = collect($res->json('students'));
        $this->assertSame([['Ana', true], ['Ben', false], ['Eva', null]], $rows->map(fn ($s) => [$s['name'], $s['going_on']])->all());
        $this->assertSame([$this->ana->email, $this->ana->phone], [$rows[0]['email'], $rows[0]['phone']]);
        $this->assertSame([['Lindy hop', 'follower', true], ['Solo jazz', null, false]],
            array_map(fn ($c) => [$c['class']['discipline']['name'], $c['role'], $c['runs']], $rows[2]['classes']));

        // Pressing it again takes the mark back.
        $this->mark($this->ana, null)->assertOk();
        $this->assertNull($this->getJson('/api/manager/term-change')->json('students.0.going_on'));
        $this->mark(User::factory()->create(), true)->assertNotFound();
        $this->putJson("/api/manager/term-change/{$this->term->id}/students/{$this->ana->id}", [])->assertStatus(422);
    }

    public function test_in_the_first_week_of_a_term_it_is_still_about_the_one_before(): void
    {
        $spring = $this->spring();
        foreach (['2027-02-10' => 'Winter', '2027-03-07' => 'Winter', '2027-03-08' => 'Spring'] as $day => $term) {
            CarbonImmutable::setTestNow($day.' 10:00:00');
            $this->getJson('/api/manager/term-change')->assertJsonPath('term.name', $term);
        }
        $this->getJson("/api/manager/term-change?term_id={$this->term->id}")
            ->assertJsonPath('term.name', 'Winter')->assertJsonPath('next.id', $spring->id);

        Term::query()->delete();
        $this->getJson('/api/manager/term-change')->assertOk()->assertJsonPath('term', null)->assertJsonPath('students', []);
    }

    public function test_it_enrols_only_those_marked_and_leaves_the_rest_as_they_are(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        $this->enrol($this->eva, 'follower');
        $this->enrol($this->eva, 'follower', $this->balboa);
        $fede = User::factory()->create(['name' => 'Fede']);
        $this->enrol($fede, 'leader');
        foreach ([$this->ana, $this->ben, $this->eva] as $student) {
            $this->mark($student, true)->assertOk();
        }
        $url = "/api/manager/term-change/{$this->term->id}/enrol";
        $this->postJson($url)->assertStatus(422)->assertJsonPath('message', 'Create the new term first.');

        $spring = $this->spring();
        // Eva signed up for one of her classes already: the other one is hers to decide.
        $this->enrol($this->eva, 'follower', null, $spring);
        $this->postJson($url)->assertOk()->assertExactJson(['students' => 2, 'enrolments' => 2, 'skipped' => []]);
        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana', 'Eva' => null], $this->partners(null, $spring));
        $this->assertSame([], $this->partners($this->balboa, $spring));

        // Again, with nobody left: a couple the school separated since stays that way.
        $this->deleteJson('/api/manager/couples/'.$this->getJson("/api/manager/classes/{$this->lindy->id}/enrolments?term_id={$spring->id}")->json('data.0.partner.couple_id'));
        $this->mark($fede, true)->assertOk();
        $this->postJson($url)->assertOk()->assertExactJson(['students' => 1, 'enrolments' => 1, 'skipped' => []]);
        $this->assertSame(['Ana' => null, 'Ben' => null, 'Eva' => null, 'Fede' => null], $this->partners(null, $spring));
    }

    public function test_reminders_note_the_day_and_leave_out_who_is_leaving(): void
    {
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.school.test']);
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->mark($this->ben, false);

        $this->postJson('/api/manager/students/reminders', ['term_id' => $spring->id, 'ids' => [$this->ana->id, $this->ben->id]])
            ->assertOk()->assertExactJson(['sent' => 1, 'skipped' => 1]);
        $this->getJson('/api/manager/term-change')
            ->assertJsonPath('students.0.reminded_at', '2027-01-11T10:00:00Z')->assertJsonPath('students.0.going_on', null)
            ->assertJsonPath('students.1.reminded_at', null);
        // Marking them later keeps the day.
        $this->mark($this->ana, true);
        $this->assertNotNull(RenewalAnswer::query()->where('user_id', $this->ana->id)->sole()->reminded_at);
    }

    public function test_today_offers_it_from_four_weeks_before_the_end_while_something_is_left(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->mark($this->ana, true);

        $this->assertNull($this->attention('2027-01-30'));
        $this->assertSame(['term' => 'Winter', 'ends_on' => '2027-02-28', 'next' => null, 'unanswered' => 1, 'to_enrol' => 1], $this->attention('2027-01-31'));

        $spring = $this->spring();
        $this->assertSame('Spring', $this->attention('2027-03-07')['next']);
        $this->assertNull($this->attention('2027-03-08'));

        $this->mark($this->ben, false);
        $this->postJson("/api/manager/term-change/{$this->term->id}/enrol")->assertOk();
        $this->assertNull($this->attention('2027-02-20'), 'Everyone has an answer and is enrolled.');
        $this->assertSame(1, Enrolment::query()->where('term_id', $spring->id)->count());
    }

    public function test_a_monthly_term_offers_it_from_its_middle(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->term->update(['ends_on' => '2027-01-31']);

        $this->assertNull($this->attention('2027-01-16'));
        $this->assertSame(1, $this->attention('2027-01-17')['unanswered']);
    }

    /** Deletes the class just as a request is about to read it, after reading who is in it. */
    private function deletedWhileReading(DanceClass $class): void
    {
        $done = false;
        DB::connection()->beforeExecuting(function (string $sql) use ($class, &$done) {
            // MySQL quotes names with backticks.
            if (! $done && str_starts_with(str_replace('`', '"', $sql), 'select * from "dance_classes" where "dance_classes"."id" in')) {
                $done = true;
                DanceClass::query()->whereKey($class->id)->delete();
            }
        });
    }

    public function test_a_class_deleted_as_the_guide_is_read_is_left_out(): void
    {
        $this->spring();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ana, 'follower', $this->balboa);
        $this->enrol($this->ben, 'leader', $this->balboa);
        $this->mark($this->ana, true)->assertOk();
        $this->mark($this->ben, true)->assertOk();
        $this->deletedWhileReading($this->balboa);

        // Ana goes on in the class that is left; Ben has none.
        $this->postJson("/api/manager/term-change/{$this->term->id}/enrol")
            ->assertOk()->assertExactJson(['students' => 1, 'enrolments' => 1, 'skipped' => []]);
        $this->assertModelMissing($this->balboa);
    }

    public function test_a_class_deleted_as_a_renewal_is_previewed_is_left_out(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader', $this->balboa);
        $this->deletedWhileReading($this->balboa);

        $this->getJson("/api/manager/terms/{$spring->id}/renewable?from_term_id={$this->term->id}")
            ->assertOk()->assertJsonCount(1, 'students')->assertJsonPath('students.0.name', 'Ana');
        $this->assertModelMissing($this->balboa);
    }

    public function test_who_the_rules_refuse_is_skipped_saying_why(): void
    {
        $spring = $this->spring();
        // Balboa moves to the same time as lindy hop: nobody can do both.
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ana, 'follower', $this->balboa);
        $this->enrol($this->ben, 'leader');
        $this->balboa->update(['weekday' => 2, 'room_id' => Room::query()->create(['name' => 'Small'])->id]);
        $this->mark($this->ana, true);
        $this->mark($this->ben, true);

        $this->postJson("/api/manager/term-change/{$this->term->id}/enrol")->assertOk()->assertExactJson([
            'students' => 2, 'enrolments' => 2,
            'skipped' => [['name' => 'Ana', 'class' => 'Balboa Beginners', 'reason' => __('students.time_clash', ['class' => 'Lindy hop Beginners', 'time' => '19:00'])]],
        ]);
        $this->assertSame([$this->lindy->id], Enrolment::query()->where('user_id', $this->ana->id)->where('term_id', $spring->id)->pluck('dance_class_id')->all());
    }

    public function test_joining_a_term_under_way_starts_at_the_next_date(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower');
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');

        $this->postJson("/api/manager/terms/{$spring->id}/renew", ['from_term_id' => $this->term->id])
            ->assertOk()->assertJsonPath('created', 1)->assertJsonPath('skipped', []);
        $this->assertSame('2027-03-10', Enrolment::query()->where('term_id', $spring->id)->sole()->starts_on->toDateString());
    }

    public function test_it_says_which_classes_were_added_after_enrolling_someone_in_the_next_term(): void
    {
        $spring = $this->spring();
        $later = fn (array $classes) => array_map(fn ($c) => [$c['class']['discipline']['name'], $c['added_later']], $classes);
        $first = fn () => $this->getJson('/api/manager/term-change')->assertOk()->json('students.0.classes');
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ana, null, $this->solo);
        $this->assertSame([['Lindy hop', false], ['Solo jazz', false]], $later($first()));

        // Only lindy hop goes on: that was a choice, and stays one when her role changes.
        CarbonImmutable::setTestNow(CarbonImmutable::now()->addDay());
        $this->enrol($this->ana, 'follower', null, $spring);
        CarbonImmutable::setTestNow(CarbonImmutable::now()->addDay());
        $this->enrol($this->ana, null, $this->solo)->update(['starts_on' => CarbonImmutable::now()->toDateString()]);
        $balboa = $this->enrol($this->ana, 'follower', $this->balboa);
        $this->assertSame(['Balboa'], array_column(array_filter($later($first()), fn ($c) => $c[1]), 0));

        // In it in the new term too, or a class not taught any more: nothing to say.
        $this->balboa->update(['active' => false]);
        $this->assertNotContains(true, array_column($first(), 'added_later'));
        $this->balboa->update(['active' => true]);
        $this->enrol($this->ana, 'follower', $balboa->danceClass, $spring);
        $this->assertNotContains(true, array_column($first(), 'added_later'));
    }

    /** A place from a waiting list says nothing about the student's other classes. */
    public function test_a_place_from_a_waiting_list_is_not_a_renewal(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower', $this->balboa);
        $given = function (User $student, DanceClass $class) use ($spring) {
            $id = $this->postJson("/api/manager/classes/{$class->id}/waitlist", ['user_id' => $student->id, 'role' => 'follower'])->assertCreated()->json('data.id');
            $this->postJson("/api/manager/waitlist/{$id}/enrol", ['term_id' => $spring->id])->assertCreated();
        };
        $given($this->ana, $this->lindy);

        $student = $this->getJson('/api/manager/term-change')->assertOk()->json('students.0');
        $this->assertSame(['Ana', false], [$student['name'], $student['enrolled']]);
        // She is asked about Balboa, and its income is still expected.
        $this->postJson('/api/manager/students/reminders', ['term_id' => $spring->id, 'ids' => [$this->ana->id]])->assertOk()->assertJsonPath('sent', 1);
        $expected = app(IncomeForecast::class)->renewals($spring);
        $this->assertSame([$this->balboa->id], $expected->pluck('dance_class_id')->all());
        $this->mark($this->ana, true)->assertOk();
        $this->postJson("/api/manager/term-change/{$this->term->id}/enrol")->assertOk()->assertExactJson(['students' => 1, 'enrolments' => 1, 'skipped' => []]);
        $this->assertSame(['Ana' => null], $this->partners($this->balboa, $spring));
        $this->getJson('/api/manager/term-change')->assertJsonPath('students.0.enrolled', true);
    }

    public function test_whoever_got_a_place_in_all_their_classes_has_nothing_left_to_enrol(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ana, 'follower');
        $this->mark($this->ana, false)->assertOk();
        $id = $this->postJson("/api/manager/classes/{$this->lindy->id}/waitlist", ['user_id' => $this->ana->id, 'role' => 'follower'])->assertCreated()->json('data.id');
        $this->postJson("/api/manager/waitlist/{$id}/enrol", ['term_id' => $spring->id])->assertCreated();
        $this->mark($this->ana, true)->assertOk();
        $this->getJson('/api/manager/term-change')->assertJsonPath('students.0.enrolled', true)->assertJsonPath('students.0.classes.0.enrolled', true);
        $this->assertCount(0, app(IncomeForecast::class)->renewals($spring));
        $this->assertNull($this->attention('2027-02-15'));

        // With another class, that one is left.
        $this->enrol($this->ana, 'follower', $this->balboa);
        $this->getJson('/api/manager/term-change')->assertJsonPath('students.0.enrolled', false)
            ->assertJsonPath('students.0.classes.0.enrolled', true)->assertJsonPath('students.0.classes.1.enrolled', false);
    }

    public function test_a_student_who_leaves_as_the_term_is_renewed_is_not_signed_up_again(): void
    {
        $read = $this->enrol($this->ana, 'leader');
        $spring = $this->spring();
        $this->someoneElseFirst('users', fn () => app(Enrolments::class)->remove($read->fresh()));

        $this->postJson("/api/manager/terms/{$spring->id}/renew", ['from_term_id' => $this->term->id])
            ->assertOk()->assertJsonPath('created', 0);
    }
}
