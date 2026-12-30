<?php

namespace Tests\Feature;

use App\Mail\RenewalReminder;
use App\Mail\SessionCancelled;
use App\Models\ClassSession;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\PushMessage;
use App\Models\Room;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Push\Notices;
use App\Support\Push\PushQueue;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\Support\FakePushService;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/**
 * Everything people are told, to their phone or by email as each one chose,
 * and the list of it in the app. Ana and Ben are partners in Lucy's class.
 */
class NoticesTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    private FakePushService $service;

    private User $lucy;

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->service = FakePushService::start();
        $this->lucy = User::factory()->teacher()->create(['name' => 'Lucy', 'teacher_scope' => 'all']);
        $this->lindy->teachers()->attach($this->lucy);
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->tuesday = $this->sessionOn('2027-01-12');
    }

    /** @return list<string> */
    private function choicesOf(User $user): array
    {
        return array_map(
            fn (array $c) => $c['group'].' '.($c['push'] ? 'push' : '').($c['email'] ? 'email' : ''),
            $this->actingAs($user)->getJson('/api/push')->assertOk()->json('choices'),
        );
    }

    private function choose(User $user, string $group, bool $push, bool $email)
    {
        return $this->actingAs($user)->putJson('/api/push/choices', ['group' => $group, 'push' => $push, 'email' => $email]);
    }

    /** @return array{int, int} how many wait to go to phones, and by email */
    private function waiting(): array
    {
        return [PushMessage::query()->count(), OutboxMessage::query()->waiting()->count()];
    }

    public function test_each_role_chooses_for_the_news_it_gets(): void
    {
        $this->assertSame(['classes pushemail', 'spots push', 'partner push', 'events push', 'reminders email'], $this->choicesOf($this->ana));
        $this->assertSame(['classes pushemail'], $this->choicesOf($this->lucy));
        $this->assertSame(['teachers pushemail'], $this->choicesOf($this->manager));

        $this->choose($this->lucy, 'teachers', true, false)->assertJsonValidationErrors('group');
        $this->choose($this->ana, 'classes', true, false)->assertOk();
        $this->choose($this->ana, 'events', false, false)->assertOk();
        $this->assertSame(['classes push', 'spots push', 'partner push', 'events ', 'reminders email'], $this->choicesOf($this->ana));
        // Nobody can miss that a class is cancelled, or that nobody teaches it.
        $this->choose($this->ana, 'classes', false, false)->assertJsonValidationErrors('email');
        $this->choose($this->ana, 'reminders', false, false)->assertJsonValidationErrors('email');
        $this->choose($this->manager, 'teachers', false, false)->assertJsonValidationErrors('email');
    }

    public function test_a_cancelled_class_reaches_the_phone_and_the_inbox_and_stays_in_the_app(): void
    {
        $this->service->phoneOf($this->ana);
        $this->service->phoneOf($this->lucy, 'lucy');
        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => 'cancelled', 'notify' => true, 'note' => "The floor is wet.\nSee you on the 19th."])
            ->assertOk()->assertJsonPath('emails.sent', 2)->assertJsonPath('emails.teachers', 1);

        $said = $this->service->shown();
        $this->assertCount(1, $said);
        $this->assertSame('Class cancelled', $said[0]['title']);
        $this->assertStringContainsString('It comes with a message', $said[0]['body']);
        // Anyone can read a lock screen.
        $this->assertStringNotContainsString('floor', $said[0]['body']);
        $this->assertStringEndsWith('/notices', $said[0]['navigate']);
        $this->assertStringContainsString('Its students are told too', $this->service->shown('lucy')[0]['body']);
        $this->assertSame(3, OutboxMessage::query()->where('kind', 'cancellation')->count());

        $this->actingAs($this->ana)->getJson('/api/notices')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('seen_at', null)
            ->assertJsonPath('data.0.title', 'Class cancelled')->assertJsonPath('data.0.note', "The floor is wet.\nSee you on the 19th.")
            ->assertJsonPath('data.0.path', "student/classes/{$this->lindy->id}?term={$this->term->id}")->assertJsonPath('data.0.group', 'classes')->assertJsonPath('data.0.lines', []);
        $seen = $this->postJson('/api/notices/seen')->assertOk()->json('seen_at');
        $this->getJson('/api/notices')->assertJsonPath('seen_at', $seen);
        // Ben only gets emails: the list has it all the same.
        $this->actingAs($this->ben)->getJson('/api/notices')->assertJsonCount(1, 'data')->assertJsonPath('seen_at', null);
        $this->actingAs($this->manager)->getJson('/api/notices')->assertJsonCount(0, 'data');
    }

    public function test_whoever_turned_that_email_off_gets_only_the_notification(): void
    {
        $this->service->phoneOf($this->ana);
        $this->choose($this->ana, 'classes', true, false)->assertOk();
        app(Notices::class)->tell($this->ana->refresh(), new SessionCancelled($this->tuesday, null));
        $this->assertSame([1, 0], $this->waiting());

        // And an email when the phone is gone, which the notice remembers.
        $this->tuesday->update(['status' => 'cancelled']);
        $this->service->answers[$this->ana->pushDevices()->sole()->endpoint] = 410;
        app(PushQueue::class)->send();
        $this->assertSame([0, 1], $this->waiting());
        $this->assertSame([null, OutboxMessage::query()->sole()->id], [Notice::query()->sole()->push_message_id, Notice::query()->sole()->outbox_message_id]);
    }

    public function test_a_school_without_email_counts_who_it_really_told(): void
    {
        config(['mail.default' => 'array']);
        $this->service->phoneOf($this->ana);
        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => 'cancelled', 'notify' => true])
            ->assertOk()->assertJsonPath('emails', ['sent' => 1, 'teachers' => 0, 'mail_configured' => false]);
        $this->assertCount(1, $this->service->shown());
    }

    public function test_a_partner_is_told_by_their_first_name_and_a_change_of_mind_never_leaves(): void
    {
        $this->ana->update(['name' => 'Ana Gil']);
        $this->link($this->ana, $this->ben);
        $this->service->phoneOf($this->ben);
        $url = "/api/student/sessions/{$this->tuesday->id}/absence";

        $this->actingAs($this->ana)->postJson($url)->assertCreated();
        $this->assertStringStartsWith("Ana can't come to Lindy hop Beginners", $this->service->shown()[0]['body']);
        $this->assertStringStartsWith("Ana Gil can't come", Notice::query()->sole()->body);
        $this->assertSame([0, 0], $this->waiting());

        // "She can after all" waits ten minutes: in the list neither.
        $this->deleteJson($url)->assertNoContent();
        $this->assertSame([1, 0], $this->waiting());
        $this->actingAs($this->ben)->getJson('/api/notices')->assertJsonCount(1, 'data');
        $this->actingAs($this->ana)->postJson($url)->assertCreated();
        $this->assertSame([0, 0], $this->waiting());
        $this->assertSame(1, Notice::query()->count());

        $this->deleteJson($url)->assertNoContent();
        CarbonImmutable::setTestNow(now()->addMinutes(11));
        app(PushQueue::class)->send();
        $this->assertCount(2, $this->service->shown());
        $this->actingAs($this->ben)->getJson('/api/notices')->assertJsonCount(2, 'data')->assertJsonPath('data.0.title', 'Your partner can come after all');
    }

    public function test_what_has_left_one_way_is_not_taken_back(): void
    {
        $this->service->phoneOf($this->ben);
        $notices = app(Notices::class);
        $tell = fn () => $notices->tell($this->ben->refresh(), new SessionCancelled($this->tuesday, null))->id;

        $id = $tell();
        $this->assertTrue($notices->takeBack($id));
        $this->assertSame([[0, 0], 0], [$this->waiting(), Notice::query()->count()]);
        $this->assertFalse($notices->takeBack($id), 'Gone already.');

        $this->tuesday->update(['status' => 'cancelled']);
        $id = $tell();
        app(PushQueue::class)->send();
        $this->assertFalse($notices->takeBack($id));
        $this->assertSame([0, 1], $this->waiting());

        $id = $tell();
        app(Outbox::class)->send();
        $this->assertFalse($notices->takeBack($id));
        $this->assertSame(2, Notice::query()->count());
    }

    public function test_the_managers_hear_on_their_phone_that_a_teacher_cannot_teach(): void
    {
        $this->service->phoneOf($this->manager);
        $this->actingAs($this->lucy)->postJson("/api/teacher/sessions/{$this->tuesday->id}/away", ['note' => 'Fever'])->assertSuccessful();

        $said = $this->service->shown()[0];
        $this->assertStringStartsWith("Lucy can't teach Lindy hop Beginners", $said['body']);
        $this->assertStringNotContainsString('Fever', $said['body']);
        $this->assertStringEndsWith("/manager/sessions/{$this->tuesday->id}", $said['navigate']);
        $this->actingAs($this->manager)->getJson('/api/notices')->assertJsonPath('data.0.note', 'Fever')->assertJsonPath('data.0.path', "manager/sessions/{$this->tuesday->id}");
    }

    public function test_the_list_goes_back_a_month(): void
    {
        $tell = fn () => app(Notices::class)->tell($this->ana, new RenewalReminder($this->term, null));
        $tell();
        CarbonImmutable::setTestNow(now()->addDays(20));
        $tell();
        CarbonImmutable::setTestNow(now()->addDays(11));
        $this->actingAs($this->ana)->getJson('/api/notices')->assertJsonCount(1, 'data');
        $this->assertSame(1, Notices::prune());
        $this->assertSame(1, Notice::query()->count());
    }

    /** Saved one by one, by name, the notices stopped a term being renewed at that moment, which holds the same students by id. */
    public function test_news_for_a_whole_class_holds_its_people_before_the_first_is_told(): void
    {
        $this->actingAs($this->manager);
        $session = $this->sessionOn('2027-01-19');
        $small = Room::query()->create(['name' => 'Small'])->id;
        // Ana and Ben are told of all of it, a teacher only of some.
        $this->lindy->teachers()->detach();
        $news = [
            'cancelled' => fn () => $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'cancelled']),
            'back on' => fn () => $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'scheduled']),
            'moved' => fn () => $this->putJson("/api/manager/sessions/{$this->sessionOn('2027-01-26')->id}/times", [
                'starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $small, 'notify' => true,
            ]),
            'a holiday' => fn () => $this->postJson('/api/manager/holidays', [
                'name' => 'Works', 'starts_on' => '2027-02-01', 'ends_on' => '2027-02-07', 'notify' => true,
            ]),
            'another hour every week' => fn () => $this->putJson("/api/manager/classes/{$this->lindy->id}", [
                'starts_at' => '18:00', 'notify' => true,
            ] + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'duration_minutes'])),
        ];

        foreach ($news as $what => $send) {
            [$before, $held] = [Notice::query()->count(), null];
            $this->someoneElseFirst('users', function () use (&$held) {
                $held = Notice::query()->count();
            });
            $send()->assertSuccessful();
            $this->assertSame([$before, $before + 2], [$held, Notice::query()->count()], $what);
        }
    }
}
