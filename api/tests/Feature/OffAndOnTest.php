<?php

namespace Tests\Feature;

use App\Mail\ClassesBackOn;
use App\Mail\HolidayClosed;
use App\Mail\SessionCancelled;
use App\Models\ClassSession;
use App\Models\Notice;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Push\PushQueue;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Tests\Support\FakePushService;
use Tests\Support\SmallSchoolTestCase;

/**
 * A class cancelled and put back on a moment later: only whoever heard that it
 * was off hears that it is on. Ana and Ben are in Lucy's class on Tuesdays;
 * today is Monday 11 January. Only Ana has a phone with notifications.
 */
class OffAndOnTest extends SmallSchoolTestCase
{
    private User $lucy;

    private ClassSession $tuesday;

    private FakePushService $service;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->service = FakePushService::start();
        $this->lucy = User::factory()->teacher()->create(['name' => 'Lucy', 'teacher_scope' => 'assigned']);
        $this->lindy->teachers()->attach($this->lucy);
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->service->phoneOf($this->ana);
        $this->tuesday = $this->sessionOn('2027-01-12');
    }

    /** No email leaves until this is raised. */
    private function emailsAnHour(int $limit): void
    {
        Setting::current()->update(['mail_hourly_limit' => $limit]);
    }

    private function turn(string $status, bool $notify = true)
    {
        return $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$this->tuesday->id}", ['status' => $status, 'notify' => $notify])->assertOk();
    }

    /** @return list<string> the title of everything in someone's Notices, the oldest first */
    private function noticesOf(User $user): array
    {
        return Notice::query()->where('user_id', $user->id)->orderBy('id')->pluck('title')->all();
    }

    public function test_whoever_had_not_heard_that_it_was_off_hears_nothing(): void
    {
        $this->emailsAnHour(0);
        $this->turn('cancelled')->assertJsonPath('emails.sent', 2)->assertJsonPath('emails.teachers', 1);
        // Ana's phone took it; Ben and Lucy only get emails, which wait.
        $this->turn('scheduled')->assertJsonPath('emails.sent', 1)->assertJsonPath('emails.teachers', 0);

        $this->assertSame(['Class cancelled', 'Your class is back on'], $this->noticesOf($this->ana));
        $this->assertSame([[], []], [$this->noticesOf($this->ben), $this->noticesOf($this->lucy)]);
        $this->emailsAnHour(100);
        app(Outbox::class)->send();
        Mail::assertNotSent(SessionCancelled::class);
        Mail::assertSent(ClassesBackOn::class, 1);
        Mail::assertSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->ana->email));

        // Cancelled for good later on: it is news to all of them.
        $this->turn('cancelled')->assertJsonPath('emails.sent', 2)->assertJsonPath('emails.teachers', 1);
        Mail::assertSent(SessionCancelled::class, 3);
        $this->turn('scheduled')->assertJsonPath('emails.sent', 2)->assertJsonPath('emails.teachers', 1);
        Mail::assertSent(ClassesBackOn::class, 4);
    }

    public function test_off_again_before_they_heard_that_it_was_on_says_nothing_either(): void
    {
        $this->turn('cancelled');
        $this->emailsAnHour(0);
        $this->turn('scheduled')->assertJsonPath('emails.sent', 2);
        $this->turn('cancelled')->assertJsonPath('emails.sent', 1)->assertJsonPath('emails.teachers', 0);
        $this->assertSame(['Class cancelled'], $this->noticesOf($this->ben));
    }

    public function test_the_same_news_again_takes_the_place_of_the_one_that_waits(): void
    {
        $this->emailsAnHour(0);
        $this->turn('cancelled');
        $this->turn('scheduled', notify: false);
        $this->turn('cancelled')->assertJsonPath('emails.sent', 2);
        $this->assertSame(['Class cancelled'], $this->noticesOf($this->ben));
    }

    public function test_put_back_on_while_the_emails_are_leaving(): void
    {
        $this->emailsAnHour(0);
        $this->turn('cancelled');
        // The outbox is at work on a batch, so nothing can be taken out of it.
        $lock = Cache::lock('outbox:sending', 60);
        $lock->get();
        $this->turn('scheduled')->assertJsonPath('emails.sent', 2);
        $lock->release();

        $this->emailsAnHour(100);
        app(Outbox::class)->send();
        // The one that they were off had nothing left to say, and so the other hasn't either.
        Mail::assertNotSent(SessionCancelled::class);
        Mail::assertSent(ClassesBackOn::class, 1);
        Mail::assertSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->ana->email));
    }

    public function test_a_holiday_deleted_at_once_is_the_same(): void
    {
        $this->emailsAnHour(0);
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Typo', 'starts_on' => '2027-01-18', 'ends_on' => '2027-01-31', 'notify' => true])
            ->assertCreated()->assertJsonPath('emails', 3)->json('id');
        $this->deleteJson("/api/manager/holidays/{$id}?notify=1")->assertOk()->assertJsonPath('emails', 1);

        $this->assertSame([], $this->noticesOf($this->ben));
        $this->emailsAnHour(100);
        app(Outbox::class)->send();
        Mail::assertNotSent(HolidayClosed::class);
        Mail::assertSent(ClassesBackOn::class, 1);
    }

    public function test_a_holiday_made_shorter_says_which_dates_are_on(): void
    {
        $this->emailsAnHour(0);
        $this->actingAs($this->manager);
        $id = $this->postJson('/api/manager/holidays', ['name' => 'Works', 'starts_on' => '2027-01-18', 'ends_on' => '2027-01-31', 'notify' => true])->json('id');
        // The news of the 19th still has to reach them.
        $this->putJson("/api/manager/holidays/{$id}", ['name' => 'Works', 'starts_on' => '2027-01-18', 'ends_on' => '2027-01-24', 'notify' => true])->assertOk()->assertJsonPath('emails', 3);
        $this->assertCount(2, $this->noticesOf($this->ben));
    }

    public function test_the_email_says_the_hour_the_class_had_when_it_was_put_back_on(): void
    {
        $this->turn('cancelled');
        $this->emailsAnHour(0);
        $this->turn('scheduled');
        $this->putJson("/api/manager/sessions/{$this->tuesday->id}/times", ['starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id])->assertOk();
        $this->emailsAnHour(100);
        app(Outbox::class)->send();
        Mail::assertSent(ClassesBackOn::class, fn (ClassesBackOn $m) => $m->hasTo($this->ben->email)
            && str_contains($m->render(), '19:00 (Big) takes place after all') && $m->envelope()->subject === 'Back on: Lindy hop Beginners on Tuesday 12 January, 19:00');
    }

    public function test_it_opens_the_class_for_whoever_can_see_it(): void
    {
        SpotClaim::query()->create(['user_id' => $this->eva->id, 'class_session_id' => $this->tuesday->id, 'role' => 'leader', 'claimed_at' => now()]);
        $page = fn (User $user) => Notice::query()->where('user_id', $user->id)->latest('id')->value('path');
        $class = "student/classes/{$this->lindy->id}?term={$this->term->id}";

        $this->turn('cancelled');
        // Eva only took a spot that day: it is on her Home.
        $this->assertSame([$class, 'student', "teacher/sessions/{$this->tuesday->id}"], [$page($this->ana), $page($this->eva), $page($this->lucy)]);
        Mail::assertSent(SessionCancelled::class, fn (SessionCancelled $m) => $m->hasTo($this->ben->email) && str_contains($m->render(), $class));
        $this->assertStringEndsWith('/'.$class, $this->service->shown()[0]['navigate']);
        $this->actingAs($this->ana)->getJson("/api/student/classes/{$this->lindy->id}?term_id={$this->term->id}")->assertOk();
        $this->actingAs($this->lucy)->getJson("/api/teacher/sessions/{$this->tuesday->id}")->assertOk();

        // Someone else teaches it: Lucy still sees the date, a substitute who is taken off doesn't.
        $this->turn('scheduled');
        $marc = User::factory()->teacher()->create(['name' => 'Marc', 'teacher_scope' => 'assigned']);
        $url = "/api/manager/sessions/{$this->tuesday->id}/teachers";
        $this->putJson($url, ['teacher_ids' => [$marc->id], 'notify' => true])->assertOk();
        $this->assertSame(["teacher/sessions/{$this->tuesday->id}", "teacher/sessions/{$this->tuesday->id}"], [$page($this->lucy), $page($marc)]);
        $this->putJson($url, ['teacher_ids' => [], 'notify' => true])->assertOk();
        $this->assertSame('teacher', $page($marc));

        // A holiday with classes of two kinds opens Home.
        $this->enrol($this->ben, 'leader', $this->balboa);
        $this->postJson('/api/manager/holidays', ['name' => 'Works', 'starts_on' => '2027-01-18', 'ends_on' => '2027-01-24', 'notify' => true])->assertCreated();
        $this->assertSame([$class, 'student'], [$page($this->ana), $page($this->ben)]);
    }

    public function test_a_phone_that_takes_nothing_is_told_by_email(): void
    {
        $this->emailsAnHour(0);
        $this->service->answers[$this->ana->pushDevices()->sole()->endpoint] = 503;
        $this->turn('cancelled');
        // Neither way has reached her yet.
        $this->turn('scheduled')->assertJsonPath('emails.sent', 0);
        CarbonImmutable::setTestNow(now()->addHour());
        app(PushQueue::class)->send();
        $this->assertSame([], $this->noticesOf($this->ana));
    }
}
