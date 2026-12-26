<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * A school for the tests about partners. Today is Monday 11 January 2027, in
 * a term from 4 January to 28 February. Lindy hop is on Tuesdays (one class
 * held, on the 5th; the next is on the 12th, and changes count from today) and Balboa on Thursdays; solo
 * jazz, on Wednesdays, has no partners.
 */
abstract class CouplesTestCase extends TestCase
{
    use MakesSchool, RefreshDatabase;

    protected User $manager;

    protected User $ana;

    protected User $ben;

    protected User $eva;

    protected Term $term;

    protected DanceClass $lindy;

    protected DanceClass $balboa;

    protected DanceClass $solo;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->manager = User::factory()->manager()->create();
        $this->ana = User::factory()->create(['name' => 'Ana', 'email' => 'ana@example.com']);
        $this->ben = User::factory()->create(['name' => 'Ben', 'email' => 'ben@example.com']);
        $this->eva = User::factory()->create(['name' => 'Eva', 'email' => 'eva@example.com']);
        $this->term = $this->makeTerm('Winter', '2027-01-04', '2027-02-28');
        $this->lindy = $this->makeClass();
        $this->solo = $this->makeClass('Solo jazz', weekday: 3, partnered: false);
        $this->balboa = $this->makeClass('Balboa', weekday: 4);
        app(SessionScheduler::class)->syncAll();
        CarbonImmutable::setTestNow('2027-01-11 10:00:00');
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    /** In the class from the start of the term. */
    protected function enrol(User $student, ?string $role, ?DanceClass $class = null, ?Term $term = null): Enrolment
    {
        return Enrolment::query()->create([
            'user_id' => $student->id, 'dance_class_id' => ($class ?? $this->lindy)->id,
            'term_id' => ($term ?? $this->term)->id, 'role' => $role,
        ]);
    }

    /** Links them, from today's point of view, and returns the couple's id. */
    protected function link(User $one, User $other, ?DanceClass $class = null): int
    {
        return $this->askToLink($one, $other, $class)->assertCreated()->json('data.id');
    }

    protected function askToLink(User $one, User $other, ?DanceClass $class = null)
    {
        return $this->actingAs($this->manager)->postJson('/api/manager/couples', [
            'dance_class_id' => ($class ?? $this->lindy)->id, 'term_id' => $this->term->id, 'user_id' => $one->id, 'partner_id' => $other->id,
        ]);
    }

    /** @return array<string, ?string> name of each student in the class => their partner's */
    protected function partners(?DanceClass $class = null, ?Term $term = null): array
    {
        return collect($this->actingAs($this->manager)
            ->getJson('/api/manager/classes/'.($class ?? $this->lindy)->id.'/enrolments?term_id='.($term ?? $this->term)->id)->assertOk()->json('data'))
            ->mapWithKeys(fn (array $e) => [$e['student']['name'] => $e['partner']['name'] ?? null])->sortKeys()->all();
    }

    protected function sessionOn(string $date, ?DanceClass $class = null): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', ($class ?? $this->lindy)->id)->where('date', $date)->firstOrFail();
    }

    /** @return list<string> who has been written to about their partner, and the subject */
    protected function mails(): array
    {
        return OutboxMessage::query()->with('user')->where('kind', 'partner')->orderBy('id')->get()
            ->map(fn (OutboxMessage $m) => $m->user->name.': '.$m->subject)->all();
    }
}
