<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\Enrolments;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Validation\ValidationException;
use Tests\Support\MakesSchool;
use Tests\Support\SomeoneElseFirst;
use Tests\TestCase;

/** Enrolments, term renewal and the student calendar. Today is Monday 2027-01-04. */
class EnrolmentTest extends TestCase
{
    use MakesSchool, RefreshDatabase, SomeoneElseFirst;

    private User $manager;

    private User $lola;

    private Term $winter;

    private DanceClass $lindyTue;

    private DanceClass $soloTue;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->lola = User::factory()->create(['name' => 'Lola']);

        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        Holiday::query()->create(['name' => 'Fiesta', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19']);

        $this->lindyTue = $this->makeClass();
        $this->soloTue = $this->makeClass('Solo jazz', 'Open', at: '19:30', partnered: false, room: 'Small');
        app(SessionScheduler::class)->syncAll();

        $this->actingAs($this->manager);
    }

    private function postEnrolment(User $student, DanceClass $class, ?string $role = 'follower', ?Term $term = null)
    {
        return $this->postJson('/api/manager/enrolments', [
            'user_id' => $student->id, 'dance_class_id' => $class->id,
            'term_id' => ($term ?? $this->winter)->id, 'role' => $role,
        ]);
    }

    public function test_enrol_with_role_and_see_roster_and_counts(): void
    {
        $this->postEnrolment($this->lola, $this->lindyTue, 'follower')->assertCreated()->assertJsonPath('data.role', 'follower');
        $this->postEnrolment(User::factory()->create(['name' => 'Pepe']), $this->lindyTue, 'leader')->assertCreated();
        $this->postEnrolment(User::factory()->create(['name' => 'Ana']), $this->lindyTue, 'both')->assertCreated();

        $this->getJson("/api/manager/classes/{$this->lindyTue->id}/enrolments?term_id={$this->winter->id}")
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.*.role', ['leader', 'follower', 'both']);

        $overview = collect($this->getJson("/api/manager/terms/{$this->winter->id}/enrolments")->json('classes'));
        $this->assertSame(
            ['leader' => 1, 'follower' => 1, 'both' => 1, 'total' => 3],
            $overview->firstWhere('id', $this->lindyTue->id)['counts'],
        );
    }

    public function test_partnered_classes_need_a_role_and_individual_ones_have_none(): void
    {
        $this->postEnrolment($this->lola, $this->lindyTue, null)->assertJsonValidationErrors('role');

        $this->postEnrolment(User::factory()->create(), $this->soloTue, 'leader')
            ->assertCreated()
            ->assertJsonPath('data.role', null);
    }

    public function test_no_double_enrolment_and_no_time_clash(): void
    {
        $this->postEnrolment($this->lola, $this->lindyTue)->assertCreated();
        $this->postEnrolment($this->lola, $this->lindyTue)->assertJsonValidationErrors('user_id');

        // Solo jazz on Tuesday 19:30 overlaps Lindy hop 19:00-20:00.
        $this->postEnrolment($this->lola, $this->soloTue, null)->assertJsonValidationErrors('dance_class_id');
    }

    public function test_only_active_students_can_be_enrolled(): void
    {
        $this->postEnrolment(User::factory()->inactive()->create(), $this->lindyTue)->assertJsonValidationErrors('user_id');
        $this->postEnrolment($this->manager, $this->lindyTue)->assertJsonValidationErrors('user_id');
    }

    public function test_change_role_and_remove(): void
    {
        $id = $this->postEnrolment($this->lola, $this->lindyTue)->json('data.id');

        $this->putJson("/api/manager/enrolments/$id", ['role' => 'leader'])->assertJsonPath('data.role', 'leader');
        $this->deleteJson("/api/manager/enrolments/$id")->assertNoContent();
        $this->assertSame(0, Enrolment::query()->count());
    }

    public function test_renew_copies_enrolments_of_active_students_and_classes(): void
    {
        $spring = $this->makeTerm('Spring', '2027-02-01', '2027-02-28');
        $gone = User::factory()->create();
        $this->postEnrolment($this->lola, $this->lindyTue, 'leader')->assertCreated();
        $this->postEnrolment($gone, $this->lindyTue)->assertCreated();
        $gone->update(['active' => false]);

        $this->postJson("/api/manager/terms/{$spring->id}/renew", ['from_term_id' => $this->winter->id])
            ->assertJsonPath('created', 1);
        // Running it again creates nothing new.
        $this->postJson("/api/manager/terms/{$spring->id}/renew", ['from_term_id' => $this->winter->id])
            ->assertJsonPath('created', 0);

        $this->assertSame('leader', Enrolment::query()->where('term_id', $spring->id)->sole()->role->value);
    }

    public function test_renewing_shows_who_would_be_enrolled_and_copies_only_the_students_picked(): void
    {
        $spring = $this->makeTerm('Spring', '2027-02-01', '2027-02-28');
        $zoe = User::factory()->create(['name' => 'Zoe']);
        $abe = User::factory()->create(['name' => 'Abe']);
        $this->postEnrolment($zoe, $this->lindyTue, 'leader')->assertCreated();
        $this->postEnrolment($abe, $this->lindyTue, 'follower')->assertCreated();
        $url = "/api/manager/terms/{$spring->id}";

        $this->getJson("$url/renewable?from_term_id={$this->winter->id}")->assertOk()
            ->assertJsonPath('term_empty', true)
            ->assertJsonPath('students.*.name', ['Abe', 'Zoe'])
            ->assertJsonPath('students.*.renewed', [false, false])
            ->assertJsonPath('students.0.classes.0.class.id', $this->lindyTue->id)
            ->assertJsonPath('students.0.classes.0.role', 'follower');
        $this->getJson("$url/renewable?from_term_id={$spring->id}")->assertJsonValidationErrors('from_term_id');

        $this->postJson("$url/renew", ['from_term_id' => $this->winter->id, 'student_ids' => [$zoe->id]])->assertOk()->assertJsonPath('created', 1);
        // Zoe has nothing left to copy; Abe is still to renew.
        $this->getJson("$url/renewable?from_term_id={$this->winter->id}")->assertOk()
            ->assertJsonPath('term_empty', false)
            ->assertJsonPath('students.*.name', ['Abe']);

        // Someone in one class of the new term has renewed, even with another class to copy.
        Enrolment::query()->create(['user_id' => $abe->id, 'dance_class_id' => $this->soloTue->id, 'term_id' => $spring->id]);
        $this->getJson("$url/renewable?from_term_id={$this->winter->id}")->assertJsonPath('students.0.renewed', true);
    }

    public function test_student_sees_their_sessions_holidays_and_classes(): void
    {
        $this->postEnrolment($this->lola, $this->lindyTue, 'follower')->assertCreated();

        $this->actingAs($this->lola);
        $res = $this->getJson('/api/student/sessions?from=2027-01-04&to=2027-01-31')->assertOk();

        $this->assertSame(['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'], array_column($res->json('data'), 'date'));
        $this->assertSame('follower', $res->json('data.0.my_role'));
        $this->assertSame('cancelled', $res->json('data.2.status'));
        $this->assertSame('Fiesta', $res->json('holidays.0.name'));

        $this->getJson('/api/student/classes')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.class.discipline.name', 'Lindy hop')
            ->assertJsonPath('data.0.term.name', 'Winter');
    }

    public function test_students_only_see_their_own_classes(): void
    {
        $this->postEnrolment(User::factory()->create(), $this->lindyTue)->assertCreated();

        $this->actingAs($this->lola)
            ->getJson('/api/student/sessions?from=2027-01-04&to=2027-01-31')
            ->assertJsonCount(0, 'data');
    }

    public function test_student_detail_lists_enrolments(): void
    {
        $this->postEnrolment($this->lola, $this->lindyTue)->assertCreated();

        $this->getJson("/api/manager/students/{$this->lola->id}")
            ->assertJsonPath('data.enrolments.0.class.level.name', 'Beginners')
            ->assertJsonPath('data.enrolments.0.term.name', 'Winter');

        $this->getJson('/api/manager/students')->assertJsonPath('data.0.enrolments_count', 1);
    }

    public function test_a_student_moves_to_another_class_with_the_next_term(): void
    {
        $spring = $this->makeTerm('Spring', '2027-02-01', '2027-02-28');
        $balboa = Discipline::query()->create(['name' => 'Balboa', 'partnered' => true]);
        // At the same time as Lindy, in another room: they leave one for the other.
        $other = DanceClass::query()->create([
            'discipline_id' => $balboa->id, 'level_id' => $balboa->levels()->create(['name' => 'Open', 'position' => 1])->id,
            'room_id' => Room::query()->where('name', 'Small')->value('id'), 'weekday' => 2, 'starts_at' => '19:00', 'duration_minutes' => 30,
        ]);
        app(SessionScheduler::class)->syncAll();
        $id = $this->postEnrolment($this->lola, $this->lindyTue)->json('data.id');
        $this->postEnrolment($this->lola, $this->lindyTue, 'follower', $spring)->assertCreated();

        CarbonImmutable::setTestNow('2027-01-06 10:00:00');
        $this->postJson("/api/manager/enrolments/{$id}/move", ['dance_class_id' => $this->lindyTue->id, 'role' => 'leader'])->assertStatus(422);
        $this->postJson("/api/manager/enrolments/{$id}/move", ['dance_class_id' => $other->id])->assertJsonValidationErrors('role');
        $this->postJson("/api/manager/enrolments/{$id}/move", ['dance_class_id' => $other->id, 'role' => 'leader', 'later_terms' => true, 'notify' => true])
            ->assertSuccessful()->assertJsonPath('emails', ['sent' => 0, 'mail_configured' => false])->assertJsonPath('data.role', 'leader')->assertJsonPath('data.dance_class_id', $other->id)
            ->assertJsonPath('later_terms', 1);
        $mail = OutboxMessage::query()->where('kind', 'class_move')->sole();
        $this->assertSame([$this->lola->id, 'You are now in Balboa Open'], [$mail->user_id, $mail->subject]);

        $rows = Enrolment::query()->orderBy('term_id')->orderBy('dance_class_id')->get()
            ->map(fn (Enrolment $e) => [$e->term_id, $e->dance_class_id, $e->starts_on?->toDateString(), $e->ends_on?->toDateString()])->all();
        // The class held on the 5th keeps them; next term only the new class.
        $this->assertEquals([
            [$this->winter->id, $this->lindyTue->id, null, '2027-01-05'],
            [$this->winter->id, $other->id, '2027-01-06', null],
            [$spring->id, $other->id, null, null],
        ], $rows);
        $this->postJson("/api/manager/enrolments/{$id}/move", ['dance_class_id' => $other->id, 'role' => 'leader'])->assertJsonValidationErrors('dance_class_id');

        // The forms start from the role they danced last in each style.
        $lola = collect($this->getJson('/api/manager/students')->json('data'))->firstWhere('id', $this->lola->id);
        $this->assertSame([
            ['discipline_id' => $this->lindyTue->discipline_id, 'role' => 'follower'],
            ['discipline_id' => $balboa->id, 'role' => 'leader'],
        ], $lola['roles']);
    }

    public function test_a_holiday_shows_what_it_cancels_and_emails_each_person_once(): void
    {
        $this->postEnrolment($this->lola, $this->lindyTue)->assertCreated();
        $solista = User::factory()->create(['name' => 'Solista', 'locale' => 'es']);
        $this->postEnrolment($solista, $this->soloTue, null)->assertCreated();
        $teacher = User::factory()->create(['name' => 'Profe', 'role' => 'teacher']);
        $this->lindyTue->teachers()->attach($teacher->id);

        // The 19th is a holiday already.
        $span = ['starts_on' => '2027-01-11', 'ends_on' => '2027-01-26'];
        $this->getJson('/api/manager/holidays/preview?'.http_build_query($span))->assertOk()
            ->assertJsonPath('sessions.*.date', ['2027-01-12', '2027-01-12', '2027-01-26', '2027-01-26'])
            ->assertJsonPath('sessions.0.name', 'Lindy hop · Beginners')->assertJsonPath('sessions.0.start', '19:00')
            ->assertJsonPath('students', 2)->assertJsonPath('teachers', 1)->assertJsonPath('mail_configured', false);
        // The account a school fills in under Settings > Email counts too.
        Setting::current()->update(['mail_host' => 'smtp.school.test']);
        $this->getJson('/api/manager/holidays/preview?'.http_build_query($span))->assertJsonPath('mail_configured', true);
        Setting::current()->update(['mail_host' => null]);
        config(['mail.default' => 'array']);

        $this->postJson('/api/manager/holidays', ['name' => 'Quiet'] + $span + ['notify' => false])->assertCreated()->assertJsonPath('emails', null);
        $this->assertSame(0, OutboxMessage::query()->count());
        $this->deleteJson('/api/manager/holidays/'.Holiday::query()->where('name', 'Quiet')->value('id'))->assertOk()->assertJsonPath('emails', null);

        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'mail.example.org']);
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Snow'] + $span + ['notify' => true])->assertCreated()
            ->assertJsonPath('emails', 3)->json('id');
        $mails = OutboxMessage::query()->with('user')->orderBy('id')->get();
        $this->assertSame(['Lola', 'Solista', 'Profe'], $mails->map(fn (OutboxMessage $m) => $m->user->name)->all());
        $this->assertSame('No classes for Snow: 11 January – 26 January', $mails[0]->subject);
        $html = unserialize(Crypt::decryptString($mails[1]->payload))->locale('es')->render();
        $this->assertStringContainsString('Solo jazz Open', $html);
        $this->assertStringContainsString('12 de enero', $html);
        $this->assertStringNotContainsString('Lindy', $html);

        // Longer, by one more week: nothing new is cancelled, so nobody is written to again.
        $this->putJson("/api/manager/holidays/{$id}", ['name' => 'Snow', 'starts_on' => '2027-01-11', 'ends_on' => '2027-01-31', 'notify' => true])
            ->assertOk()->assertJsonPath('emails', 0);
        $this->assertSame(3, OutboxMessage::query()->count());
    }

    public function test_a_student_deactivated_meanwhile_is_not_enrolled(): void
    {
        $old = $this->lola->fresh();
        $this->lola->update(['active' => false]);
        $this->expectException(ValidationException::class);
        app(Enrolments::class)->enrol($old, $this->lindyTue, $this->winter, ['role' => 'leader']);
    }

    public function test_a_student_is_not_enrolled_twice(): void
    {
        $this->someoneElseFirst('users', fn () => app(Enrolments::class)->enrol($this->lola, $this->lindyTue, $this->winter, ['role' => 'leader']));

        $this->postEnrolment($this->lola, $this->lindyTue, 'leader')->assertUnprocessable()->assertJsonPath('message', 'This student is already in this class for that term.');
    }
}
