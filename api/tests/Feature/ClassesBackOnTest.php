<?php

namespace Tests\Feature;

use App\Mail\ClassesBackOn;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\OutboxMessage;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Emails about cancelled classes that take place after all: one a manager puts
 * back on, or those of a holiday that is shortened or deleted. Today is Monday
 * 2027-01-04. Lindy hop is on Tuesdays at 19:00 with Ana, solo jazz on
 * Wednesdays at 20:00 with Ana and Bea; Marta teaches both.
 */
class ClassesBackOnTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private DanceClass $lindy;

    private DanceClass $solo;

    private User $ana;

    private User $bea;

    private User $marta;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->makeSchool();
        $term = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $this->lindy = $this->makeClass(level: 'Open', partnered: false);
        $this->solo = $this->makeClass('Solo jazz', 'Open', 3, '20:00', partnered: false);
        app(SessionScheduler::class)->syncAll();

        $this->ana = User::factory()->create(['name' => 'Ana', 'locale' => 'es']);
        $this->bea = User::factory()->create(['name' => 'Bea']);
        $this->marta = User::factory()->teacher()->create(['name' => 'Marta']);
        foreach ([[$this->ana, $this->lindy], [$this->ana, $this->solo], [$this->bea, $this->solo]] as [$user, $class]) {
            Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $class->id, 'term_id' => $term->id]);
        }
        $this->lindy->teachers()->attach($this->marta->id);
        $this->solo->teachers()->attach($this->marta->id);
        $this->actingAs(User::factory()->manager()->create());
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function dateOf(DanceClass $class, string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('date', $date)->sole();
    }

    public function test_a_class_put_back_on_emails_everyone_expected_with_the_note(): void
    {
        $session = $this->dateOf($this->lindy, '2027-01-05');
        SpotClaim::query()->create(['user_id' => $this->bea->id, 'class_session_id' => $session->id, 'role' => 'leader', 'claimed_at' => now()]);
        $url = "/api/manager/sessions/{$session->id}";
        $this->patchJson($url, ['status' => 'cancelled', 'notify' => false])->assertOk();

        $this->patchJson($url, ['status' => 'scheduled', 'note' => 'Marta is well again'])->assertOk()
            ->assertJsonPath('data.status', 'scheduled')
            ->assertJsonPath('emails', ['sent' => 2, 'teachers' => 1, 'failed' => 0, 'mail_configured' => true]);

        Mail::assertSent(ClassesBackOn::class, 3);
        Mail::assertSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->ana->email) && $m->locale === 'es' && $m->note === 'Marta is well again');
        Mail::assertSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->marta->email) && $m->forTeacher);
        $this->assertSame('Sí hay clase: Lindy hop Open el martes 5 de enero, 19:00', OutboxMessage::query()->where('user_id', $this->ana->id)->value('subject'));

        // It is on already: nothing new to say.
        $this->patchJson($url, ['status' => 'scheduled'])->assertJsonPath('emails', null);
        Mail::assertSent(ClassesBackOn::class, 3);
    }

    public function test_nobody_is_emailed_when_unticked_or_once_the_class_is_over(): void
    {
        $url = '/api/manager/sessions/'.$this->dateOf($this->lindy, '2027-01-05')->id;
        $this->patchJson($url, ['status' => 'cancelled', 'notify' => false]);
        $this->patchJson($url, ['status' => 'scheduled', 'notify' => false])->assertJsonPath('emails', null);

        $this->patchJson($url, ['status' => 'cancelled', 'notify' => false]);
        CarbonImmutable::setTestNow('2027-01-06 10:00:00');
        $this->patchJson($url, ['status' => 'scheduled'])->assertOk()->assertJsonPath('emails', null);
        Mail::assertNothingSent();
    }

    public function test_the_email_names_the_class_and_shows_the_note_as_typed(): void
    {
        $id = $this->dateOf($this->lindy, '2027-01-05')->id;
        $mail = (new ClassesBackOn([$id], '[Pay here](https://evil.example)'))->locale('en');
        $mail->assertHasSubject('Back on: Lindy hop Open on Tuesday 5 January, 19:00');
        $mail->assertSeeInText('It was cancelled, but Lindy hop Open on Tuesday 5 January, 19:00 (Big) takes place after all.');
        $this->assertStringNotContainsString('href="https://evil.example', $mail->render());

        $teacher = (new ClassesBackOn([$id], null, forTeacher: true))->locale('en');
        $teacher->assertSeeInText('Its students are told too.');
        $this->assertStringContainsString('/teacher', $teacher->render());
    }

    public function test_deleting_a_holiday_tells_each_person_once_with_all_their_classes(): void
    {
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Works', 'starts_on' => '2027-01-11', 'ends_on' => '2027-01-17'])->json('id');
        $this->getJson("/api/manager/holidays/preview?holiday_id={$id}")->assertOk()
            ->assertJsonPath('sessions', [])->assertJsonPath('restored.*.date', ['2027-01-12', '2027-01-13'])
            ->assertJsonPath('students', 2)->assertJsonPath('teachers', 1);

        $this->deleteJson("/api/manager/holidays/{$id}?notify=1")->assertOk()->assertJsonPath('emails', 3);

        $this->assertSame('scheduled', $this->dateOf($this->lindy, '2027-01-12')->status->value);
        Mail::assertSent(ClassesBackOn::class, 3);
        $mail = Mail::sent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->ana->email))->sole();
        $html = $mail->locale('es')->render();
        $this->assertStringContainsString('martes 12 de enero, 19:00', $html);
        $this->assertStringContainsString('miércoles 13 de enero, 20:00', $html);
        $this->assertCount(1, Mail::sent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->bea->email))->sole()->sessionIds);
    }

    public function test_shortening_a_holiday_tells_only_those_whose_class_is_back_on(): void
    {
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Works', 'starts_on' => '2027-01-11', 'ends_on' => '2027-01-20'])->json('id');
        // The 19th and 20th come back, but another holiday has the 20th too.
        Holiday::query()->create(['name' => 'Local day', 'starts_on' => '2027-01-20', 'ends_on' => '2027-01-20']);
        $days = ['starts_on' => '2027-01-11', 'ends_on' => '2027-01-17'];
        $this->getJson('/api/manager/holidays/preview?'.http_build_query($days + ['holiday_id' => $id]))->assertOk()
            ->assertJsonPath('sessions', [])->assertJsonPath('restored.*.date', ['2027-01-19'])->assertJsonPath('students', 1);

        $this->putJson("/api/manager/holidays/{$id}", ['name' => 'Works', 'notify' => true] + $days)->assertOk()->assertJsonPath('emails', 2);

        Mail::assertSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->ana->email)
            && $m->sessionIds === [$this->dateOf($this->lindy, '2027-01-19')->id]);
        Mail::assertNotSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->bea->email));
        $this->assertSame('cancelled', $this->dateOf($this->solo, '2027-01-20')->status->value);

        // Without the days it is about deleting a saved holiday, so that one is needed.
        $this->getJson('/api/manager/holidays/preview')->assertUnprocessable();
        $this->getJson("/api/manager/holidays/preview?holiday_id={$id}&starts_on=2027-01-11")->assertUnprocessable();
    }
}
