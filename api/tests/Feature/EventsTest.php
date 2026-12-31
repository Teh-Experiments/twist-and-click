<?php

namespace Tests\Feature;

use App\Mail\EventNews;
use App\Models\AuditEvent;
use App\Models\ClassSession;
use App\Models\Event;
use App\Models\Holiday;
use App\Models\Room;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * School events: managers add them with any number of dates, students and
 * teachers see the published ones, emails go out only when asked, and the
 * calendar link carries them.
 *
 * Today is Monday 2027-01-04 in Madrid. Lindy hop Beginners is on Fridays
 * from 20:00 to 21:00 in the Big room.
 */
class EventsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private User $ana;

    private User $bea;

    private Room $big;

    /** A tiny valid PNG as a data URL. */
    private const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->makeSchool();
        $this->manager = User::factory()->manager()->create();
        $this->ana = User::factory()->create(['name' => 'Ana']);
        $this->bea = User::factory()->create(['name' => 'Bea']);
        $this->big = Room::query()->create(['name' => 'Big']);
        $this->makeClass(weekday: 5, at: '20:00');
        $this->makeTerm('Winter', '2027-01-04', '2027-03-31', 'quarterly');
        app(SessionScheduler::class)->syncAll();
    }

    public function test_an_event_saved_without_naming_its_button_still_opens(): void
    {
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/events', $this->social(['link_url' => 'https://example.com', 'link_label' => 'tickets']))->assertCreated()->json('data.id');
        $basics = collect($this->social())->except(['link_url', 'link_label'])->all();
        // Neither is sent, or only one: what is not sent stays.
        $this->putJson("/api/manager/events/{$id}", $basics)->assertOk()->assertJsonPath('data.link', ['url' => 'https://example.com', 'label' => 'tickets']);
        $this->putJson("/api/manager/events/{$id}", ['link_label' => 'info'] + $basics)->assertJsonPath('data.link.label', 'info');
        $this->putJson("/api/manager/events/{$id}", ['link_url' => null] + $basics)->assertJsonPath('data.link', null);
        // One saved like that by an earlier version.
        Event::query()->whereKey($id)->update(['link_url' => 'https://example.com', 'link_label' => null]);
        $this->getJson('/api/manager/events')->assertOk()->assertJsonPath('data.0.link.label', 'info');
    }

    public function test_saving_an_event_from_an_old_page_does_not_undo_its_cancellation(): void
    {
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/events', $this->social())->assertCreated()->json('data.id');
        $this->putJson("/api/manager/events/{$id}", $this->social(['state' => 'cancelled']))->assertJsonPath('data.state', 'cancelled');

        // The other page still shows it published: a plain save says nothing about the state.
        $text = collect($this->social(['tagline' => 'New words']))->except('state')->all();
        $this->putJson("/api/manager/events/{$id}", $text)->assertOk()
            ->assertJsonPath('data.state', 'cancelled')->assertJsonPath('data.tagline', 'New words');
        $this->postJson('/api/manager/events', $text)->assertJsonValidationErrors('state');
    }

    /** @return array<string, mixed> */
    private function social(array $with = []): array
    {
        return $with + [
            'name' => 'Swing en el Teatro',
            'kind' => 'social',
            'state' => 'published',
            'tagline' => 'Open class and DJ social',
            'venue' => 'Teatro de ejemplo',
            'price' => '5 € in advance',
            'link_url' => 'https://tickets.example/teatro',
            'link_label' => 'tickets',
            'dates' => [
                ['starts_on' => '2027-01-13', 'starts_at' => '22:00', 'ends_at' => '00:00'],
                ['starts_on' => '2027-02-03', 'starts_at' => '22:00', 'ends_at' => '00:00', 'note' => 'Lemons edition'],
            ],
        ];
    }

    public function test_a_manager_adds_an_event_with_dates_and_a_poster(): void
    {
        $res = $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social(['poster' => self::PNG]))->assertCreated();

        $res->assertJsonPath('data.kind', 'social')
            ->assertJsonPath('data.link', ['url' => 'https://tickets.example/teatro', 'label' => 'tickets'])
            ->assertJsonPath('data.next.starts_on', '2027-01-13')
            ->assertJsonPath('data.last_day', '2027-02-03')
            ->assertJsonPath('data.past', false)
            ->assertJsonPath('emailed', 0);
        $this->assertCount(2, $res->json('data.dates'));
        $this->assertNotNull($res->json('data.published_at'));
        $this->assertSame(1, AuditEvent::query()->where('action', 'event_published')->count());

        $poster = $res->json('data.poster_url');
        $this->assertStringStartsWith('api/events/', $poster);
        $this->actingAs($this->ana)->get('/'.$poster)->assertOk()->assertHeader('Content-Type', 'image/png');
    }

    public function test_mistakes_are_explained_in_the_language_on_screen(): void
    {
        $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social([
            'link_url' => 'tickets.example',
            'dates' => [
                ['starts_on' => '2027-01-13', 'starts_at' => '22:00'],
                ['starts_on' => '2027-01-20', 'ends_on' => '2027-01-19'],
            ],
        ]), ['Accept-Language' => 'es'])->assertStatus(422)->assertJson(['errors' => [
            'link_url' => ['El campo enlace para apuntarse o entradas debe ser una dirección web completa, con https:// delante.'],
            'dates.0.ends_at' => ['El campo hora de fin es obligatorio.'],
            'dates.1.ends_on' => ['El último día debe ser posterior al primero.'],
        ]]);
    }

    public function test_an_event_can_end_after_midnight_but_not_before_it_starts(): void
    {
        $this->actingAs($this->manager);
        $save = fn (array $date) => $this->postJson('/api/manager/events', $this->social(['dates' => [['starts_on' => '2027-01-13'] + $date]]));
        $save(['starts_at' => '23:00', 'ends_at' => '02:00'])->assertCreated();
        $save(['starts_at' => '20:00', 'ends_at' => '10:00', 'ends_on' => '2027-01-14'])->assertCreated();
        foreach ([['20:00', '19:00'], ['20:00', '20:00'], ['10:00', '09:30']] as [$from, $to]) {
            $save(['starts_at' => $from, 'ends_at' => $to])->assertStatus(422)
                ->assertJsonPath('errors', ['dates.0.ends_at' => ['It ends before it starts. Correct the end time or, if it ends on another day, fill in the last day.']]);
        }
    }

    public function test_dates_are_changed_added_and_taken_away_in_one_save(): void
    {
        $event = $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social())->json('data');
        [$first] = $event['dates'];

        $this->putJson('/api/manager/events/'.$event['id'], $this->social(['dates' => [
            ['id' => $first['id'], 'starts_on' => '2027-01-13', 'starts_at' => '22:00', 'ends_at' => '00:00', 'cancelled' => true],
            ['starts_on' => '2027-03-03', 'starts_at' => '22:00', 'ends_at' => '00:00'],
        ]]))->assertOk()
            ->assertJsonPath('data.dates.0.id', $first['id'])
            ->assertJsonPath('data.dates.0.cancelled', true)
            ->assertJsonPath('data.dates.1.starts_on', '2027-03-03')
            // A cancelled date is not the next one.
            ->assertJsonPath('data.next.starts_on', '2027-03-03');
        $this->assertSame(2, Event::query()->sole()->dates()->count());
    }

    public function test_a_party_that_goes_on_past_midnight_is_not_over_until_it_ends(): void
    {
        $this->actingAs($this->manager);
        foreach (['Late' => ['starts_at' => '22:00', 'ends_at' => '03:00'], 'All day' => []] as $name => $times) {
            $this->postJson('/api/manager/events', ['name' => $name, 'kind' => 'party', 'state' => 'published', 'dates' => [['starts_on' => '2027-01-16'] + $times]])->assertCreated();
        }
        $past = fn () => collect($this->actingAs($this->ana)->getJson('/api/events')->assertOk()->json('data'))->map(fn (array $e) => [$e['past'], $e['next'] === null])->all();
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2027-01-17 01:30', 'Europe/Madrid'));
        $this->assertSame([[false, false], [true, true]], $past());
        CarbonImmutable::setTestNow(CarbonImmutable::parse('2027-01-17 03:01', 'Europe/Madrid'));
        $this->assertSame([[true, true], [true, true]], $past());
    }

    public function test_students_see_published_and_cancelled_events_but_not_drafts(): void
    {
        $this->actingAs($this->manager);
        $this->postJson('/api/manager/events', $this->social());
        $draft = $this->postJson('/api/manager/events', ['name' => 'Secret party', 'kind' => 'party', 'state' => 'draft', 'dates' => []])->json('data.id');
        $this->postJson('/api/manager/events', ['name' => 'The Garden', 'kind' => 'practice', 'state' => 'cancelled', 'dates' => []]);
        // Ended more than 30 days ago: off the students' list.
        $this->postJson('/api/manager/events', ['name' => 'Old party', 'kind' => 'party', 'state' => 'published', 'dates' => [['starts_on' => '2026-11-20']]]);
        $this->postJson('/api/manager/events', ['name' => 'Christmas party', 'kind' => 'party', 'state' => 'published', 'dates' => [['starts_on' => '2026-12-19']]]);

        $res = $this->actingAs($this->ana)->getJson('/api/events')->assertOk();
        $this->assertSame(['Swing en el Teatro', 'The Garden', 'Christmas party'], array_column($res->json('data'), 'name'));
        $this->assertTrue($res->json('data.2.past'));
        $res->assertJsonPath('seen_at', null);
        $this->getJson('/api/events/'.$draft)->assertNotFound();
        $this->get('/api/events/'.$draft.'/poster')->assertNotFound();

        $this->postJson('/api/events/seen')->assertOk();
        $this->assertNotNull($this->ana->fresh()->events_seen_at);

        $teacher = User::factory()->teacher()->create();
        $this->actingAs($teacher)->getJson('/api/events')->assertOk()->assertJsonCount(3, 'data');
        $this->actingAs($this->manager)->getJson('/api/manager/events')->assertJsonCount(5, 'data');
    }

    public function test_students_are_emailed_only_when_the_manager_asks(): void
    {
        $this->bea->forceFill(['notice_choices' => ['events' => ['push' => false, 'email' => false]]])->save();
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/events', $this->social(['state' => 'draft']))->json('data.id');

        $this->putJson('/api/manager/events/'.$id, $this->social(['notify' => true]))->assertJsonPath('emailed', 1);
        // Saving again with nothing new to tell sends nothing.
        $this->putJson('/api/manager/events/'.$id, $this->social(['notify' => true, 'price' => '6 €']))->assertJsonPath('emailed', 0);
        $moved = $this->social(['notify' => true]);
        $moved['dates'][0]['starts_on'] = '2027-01-20';
        $this->putJson('/api/manager/events/'.$id, $moved)->assertJsonPath('emailed', 1);
        $this->putJson('/api/manager/events/'.$id, $this->social(['state' => 'cancelled']))->assertJsonPath('emailed', 0);

        app(Outbox::class)->send();
        Mail::assertSent(EventNews::class, 2);
        Mail::assertSent(EventNews::class, fn (EventNews $m) => $m->hasTo($this->ana->email) && $m->what === 'published');
        Mail::assertSent(EventNews::class, fn (EventNews $m) => $m->what === 'changed');
        Mail::assertNotSent(EventNews::class, fn (EventNews $m) => $m->hasTo($this->bea->email));
        $this->assertSame(1, AuditEvent::query()->where('action', 'event_cancelled')->count());

        $this->actingAs($this->ana)->putJson('/api/events/preferences', ['calendar' => false])->assertExactJson(['calendar' => false]);
    }

    public function test_the_form_warns_of_classes_in_the_room_and_holidays(): void
    {
        Holiday::query()->create(['name' => 'Carnival', 'starts_on' => '2027-02-08', 'ends_on' => '2027-02-09']);
        $res = $this->actingAs($this->manager)->postJson('/api/manager/events/conflicts', ['room_id' => $this->big->id, 'dates' => [
            ['starts_on' => '2027-01-08', 'starts_at' => '20:30', 'ends_at' => '23:00'],
            ['starts_on' => '2027-01-08', 'starts_at' => '22:00', 'ends_at' => '23:00'],
            ['starts_on' => '2027-02-09'],
        ]])->assertOk();

        $session = ClassSession::query()->where('date', '2027-01-08')->sole();
        $this->assertSame([
            ['date' => '2027-01-08', 'kind' => 'class', 'name' => 'Lindy hop Beginners 20:00', 'session_id' => $session->id],
            ['date' => '2027-02-09', 'kind' => 'holiday', 'name' => 'Carnival'],
        ], $res->json('data'));
    }

    public function test_the_form_warns_of_another_event_in_the_room(): void
    {
        $this->actingAs($this->manager);
        $make = fn (string $name, array $dates, array $more = []) => $this->postJson('/api/manager/events', $more + $this->social(['name' => $name, 'room_id' => $this->big->id, 'dates' => $dates]))
            ->assertCreated()->json('data.id');
        // Saturday night until one in the morning, a whole Sunday, one cancelled day and one elsewhere.
        $social = $make('Social', [['starts_on' => '2027-01-09', 'starts_at' => '21:30', 'ends_at' => '01:00']]);
        $make('Workshop', [['starts_on' => '2027-01-17']]);
        $make('Off', [['starts_on' => '2027-01-23', 'cancelled' => true], ['starts_on' => '2027-02-20']]);
        $make('Away', [['starts_on' => '2027-01-09', 'starts_at' => '21:30', 'ends_at' => '23:00']], ['room_id' => null, 'venue' => 'Park']);

        $ask = fn (array $date, ?int $id = null) => $this->postJson('/api/manager/events/conflicts', ['room_id' => $this->big->id, 'event_id' => $id, 'dates' => [$date]])->assertOk()->json('data');
        $this->assertSame([['date' => '2027-01-09', 'kind' => 'event', 'name' => 'Social 21:30']], $ask(['starts_on' => '2027-01-09', 'starts_at' => '22:00', 'ends_at' => '23:00']));
        // Already the next day, but the night before is not over.
        $this->assertCount(1, $ask(['starts_on' => '2027-01-10', 'starts_at' => '00:30', 'ends_at' => '02:00']));
        $this->assertSame([], $ask(['starts_on' => '2027-01-10', 'starts_at' => '01:00', 'ends_at' => '02:00']));
        $this->assertSame('Workshop', $ask(['starts_on' => '2027-01-17', 'starts_at' => '10:00', 'ends_at' => '11:00'])[0]['name']);
        $this->assertSame([], $ask(['starts_on' => '2027-01-23']));
        // An event does not run into itself.
        $this->assertSame([], $ask(['starts_on' => '2027-01-09', 'starts_at' => '22:00', 'ends_at' => '23:00'], $social));
    }

    public function test_duplicate_and_delete(): void
    {
        $id = $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social(['poster' => self::PNG]))->json('data.id');

        $copy = $this->postJson('/api/manager/events/'.$id.'/duplicate')->assertCreated()
            ->assertJsonPath('data.state', 'draft')->assertJsonPath('data.dates', [])->assertJsonPath('data.published_at', null);
        $this->assertNotNull($copy->json('data.poster_url'));

        $this->deleteJson('/api/manager/events/'.$id)->assertNoContent();
        $this->assertSame(1, Event::query()->count());
        $this->assertSame(1, AuditEvent::query()->where('action', 'event_deleted')->count());
    }

    public function test_bad_input_is_refused(): void
    {
        $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social([
            'kind' => 'rave', 'link_url' => 'javascript:alert(1)', 'poster' => 'data:image/svg+xml;base64,PHN2Zz4=',
            'dates' => [['starts_on' => '2027-01-10', 'ends_on' => '2027-01-09', 'starts_at' => '25:00']],
        ]))->assertUnprocessable()->assertJsonValidationErrors(['kind', 'link_url', 'poster', 'dates.0.ends_on', 'dates.0.starts_at']);
    }

    public function test_the_calendar_link_has_the_events_unless_turned_off(): void
    {
        $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social());
        $this->postJson('/api/manager/events', ['name' => 'Swing Weekend', 'kind' => 'festival', 'state' => 'published', 'dates' => [['starts_on' => '2027-04-23', 'ends_on' => '2027-04-25']]]);
        $path = parse_url($this->actingAs($this->ana)->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $this->app['auth']->forgetGuards();

        $ics = $this->get($path)->assertOk()->getContent();
        // 22:00 to midnight in Madrid is 21:00 to 23:00 UTC.
        $this->assertStringContainsString("DTSTART:20270113T210000Z\r\nDTEND:20270113T230000Z", $ics);
        $this->assertStringContainsString('SUMMARY:Swing en el Teatro · Lemons edition', $ics);
        $this->assertStringContainsString("DTSTART;VALUE=DATE:20270423\r\nDTEND;VALUE=DATE:20270426", $ics);
        $this->assertStringContainsString('LOCATION:Teatro de ejemplo', $ics);

        $this->ana->forceFill(['calendar_events' => false])->save();
        $this->assertStringNotContainsString('Teatro', $this->get($path)->getContent());
    }

    public function test_one_event_is_added_to_a_calendar_from_its_page(): void
    {
        $id = $this->actingAs($this->manager)->postJson('/api/manager/events', $this->social())->json('data.id');
        $weekend = $this->postJson('/api/manager/events', ['name' => '週末', 'kind' => 'festival', 'state' => 'published', 'dates' => [
            ['starts_on' => '2027-04-23', 'ends_on' => '2027-04-25'],
            ['starts_on' => '2027-05-07', 'cancelled' => true],
        ]])->json('data.id');

        $res = $this->actingAs($this->ana)->get("/api/events/{$id}/calendar.ics")->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename="swing-en-el-teatro.ics"');
        $ics = $res->getContent();
        $this->assertStringStartsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n", $ics);
        $this->assertStringContainsString("DTSTART:20270113T210000Z\r\nDTEND:20270113T230000Z", $ics);
        // What every entry must have, or some calendar apps refuse the file.
        $this->assertSame(substr_count($ics, 'BEGIN:VEVENT'), substr_count($ics, 'DTSTAMP:'));

        $ics = $this->get("/api/events/{$weekend}/calendar.ics")->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename="event.ics"')->getContent();
        $this->assertSame(1, substr_count($ics, 'BEGIN:VEVENT'));

        // Nothing left to add once its dates are over, or it is cancelled; a draft is the managers'.
        Event::query()->whereKey($id)->update(['state' => 'cancelled']);
        $this->get("/api/events/{$id}/calendar.ics")->assertNotFound();
        Event::query()->whereKey($id)->update(['state' => 'draft']);
        $this->get("/api/events/{$id}/calendar.ics")->assertNotFound();
        $this->actingAs($this->manager)->get("/api/events/{$id}/calendar.ics")->assertOk();
        $this->travelTo('2027-04-26 10:00:00');
        $this->get("/api/events/{$weekend}/calendar.ics")->assertNotFound();
    }

    public function test_a_poster_that_is_not_a_picture_is_refused(): void
    {
        $this->actingAs($this->manager);
        foreach (['data:image/png;base64,'.base64_encode('not a picture'), str_replace('png', 'jpeg', self::PNG), 'data:image/png;base64,A'] as $poster) {
            $this->postJson('/api/manager/events', $this->social(['poster' => $poster]))
                ->assertUnprocessable()->assertJsonValidationErrors(['poster']);
        }
        $this->assertSame(0, Event::query()->count());
    }

    public function test_a_draft_and_its_poster_are_only_for_managers(): void
    {
        $event = Event::query()->create(['name' => 'Social', 'kind' => 'social', 'state' => 'draft']);
        $event->poster()->create(['image' => 'data:image/png;base64,'.base64_encode('png'), 'fingerprint' => 'abc']);
        $this->actingAs($this->ana)->getJson("/api/events/$event->id")->assertNotFound();
        $this->get("/api/events/$event->id/poster")->assertNotFound();
        $this->actingAs($this->manager)->get("/api/events/$event->id/poster")->assertOk();

        $event->poster()->delete();
        $this->get("/api/events/$event->id/poster")->assertNotFound();
    }
}
