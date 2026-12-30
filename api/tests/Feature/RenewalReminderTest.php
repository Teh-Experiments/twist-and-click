<?php

namespace Tests\Feature;

use App\Mail\RenewalReminder;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\Term;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** A manager reminds students to sign up for a term, from the students list. Today is Monday 2027-01-04. */
class RenewalReminderTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private Term $autumn;

    private Term $spring;

    private DanceClass $lindy;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['school_name' => 'Swing BCN']);
        $this->actingAs(User::factory()->manager()->create());
        app()->setLocale('en');

        $this->autumn = $this->makeTerm('Autumn', '2026-10-01', '2026-12-31', 'quarterly');
        $this->spring = $this->makeTerm('Spring', '2027-04-01', '2027-06-30', 'quarterly');
        $this->lindy = $this->makeClass(level: 'Open');
    }

    public function test_only_active_students_not_in_the_term_get_it(): void
    {
        Mail::fake();
        $lola = User::factory()->create(['name' => 'Lola']);
        $pepe = User::factory()->create(['name' => 'Pepe']);
        Enrolment::query()->create(['user_id' => $pepe->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->spring->id, 'role' => 'leader']);
        $gone = User::factory()->create(['active' => false]);
        $teacher = User::factory()->teacher()->create();

        $this->postJson('/api/manager/students/reminders', [
            'term_id' => $this->spring->id,
            'ids' => [$lola->id, $pepe->id, $gone->id, $teacher->id, $lola->id],
            'note' => '  Early-bird price until March 15.  ',
        ])->assertOk()->assertExactJson(['sent' => 1, 'skipped' => 3]);

        $row = OutboxMessage::query()->sole();
        $this->assertSame([$lola->id, 'renewal', '2027-06-30'], [$row->user_id, $row->kind, $row->expires_at?->toDateString()]);
        Mail::assertSent(RenewalReminder::class, fn (RenewalReminder $m) => $m->hasTo($lola->email)
            && $m->term->is($this->spring) && $m->note === 'Early-bird price until March 15.');
    }

    public function test_the_email_says_when_the_term_starts_and_shows_the_note(): void
    {
        $mail = new RenewalReminder($this->spring, 'Early-bird price <b>until</b> March 15.');

        $this->assertSame('Spring: keep your spot', $mail->envelope()->subject);
        $html = $mail->render();
        $this->assertStringContainsString('Spring starts on Thursday 1 April', $html);
        $this->assertStringContainsString('From the school:', $html);
        $this->assertStringContainsString('&lt;b&gt;until&lt;/b&gt;', $html);
        $this->assertStringNotContainsString('<b>until</b>', $html);
    }

    public function test_once_the_term_has_started_the_email_says_so(): void
    {
        CarbonImmutable::setTestNow('2027-04-05 10:00:00');

        $html = (new RenewalReminder($this->spring, null))->render();
        $this->assertStringContainsString('Spring has started and you are not in any class yet', $html);
        $this->assertStringNotContainsString('From the school:', $html);
    }

    public function test_a_term_that_has_ended_is_refused(): void
    {
        $lola = User::factory()->create();

        $this->postJson('/api/manager/students/reminders', ['term_id' => $this->autumn->id, 'ids' => [$lola->id]])
            ->assertStatus(422)->assertJsonPath('message', 'This term has ended: choose a current or later one.');
        $this->postJson('/api/manager/students/reminders', ['term_id' => $this->spring->id, 'ids' => []])
            ->assertStatus(422)->assertJsonValidationErrors('ids');
        $this->assertSame(0, OutboxMessage::query()->count());
    }

    public function test_the_same_reminder_sent_twice_is_one_email(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'mail.example.com']);
        Mail::fake();
        $ana = User::factory()->create();
        $this->enrol($ana, 'leader', null, $this->autumn);
        $remind = fn () => $this->postJson('/api/manager/students/reminders', ['term_id' => $this->spring->id, 'ids' => [$ana->id]]);
        $remind()->assertJsonPath('sent', 1);
        $remind()->assertJsonPath('sent', 0)->assertJsonPath('skipped', 1);
        CarbonImmutable::setTestNow('2027-01-04 10:02:00');
        $remind()->assertJsonPath('sent', 1);
    }
}
