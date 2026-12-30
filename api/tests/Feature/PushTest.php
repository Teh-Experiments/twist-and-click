<?php

namespace Tests\Feature;

use App\Enums\NoticeGroup;
use App\Mail\SpotOpened;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\PushDevice;
use App\Models\PushMessage;
use App\Models\Setting;
use App\Models\SpotAlert;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Push\DeviceName;
use App\Support\Push\Notices;
use App\Support\Push\PushDevices;
use App\Support\Push\PushKeys;
use App\Support\Push\PushQueue;
use App\Support\Push\PushServices;
use App\Support\Schedule\SessionScheduler;
use App\Support\System\DatabaseBackup;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Tests\Support\FakePushService;
use Tests\Support\MakesSchool;
use Tests\Support\SomeoneElseFirst;
use Tests\TestCase;

/**
 * Notifications on phones and computers: turning them on, what they say, and
 * the email when they cannot arrive. It is four hours before a class with a
 * leader and a follower, where Ana and Bea could take the leader's spot.
 */
class PushTest extends TestCase
{
    use MakesSchool, RefreshDatabase, SomeoneElseFirst;

    private User $ana;

    private User $bea;

    private User $leader;

    private ClassSession $session;

    private FakePushService $service;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-05 14:05:00');
        Mail::fake();
        // A real-looking account, so the app treats email as set up.
        config(['app.url' => 'https://classes.example.com', 'mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->makeTerm('Winter', '2027-01-04', '2027-01-31');
        $class = $this->makeClass(level: 'Intermediate', position: 2);
        $theirs = $this->makeClass(level: 'Advanced', weekday: 3, at: '20:00', position: 3);
        app(SessionScheduler::class)->syncAll();
        $this->session = ClassSession::query()->where('dance_class_id', $class->id)->where('date', '2027-01-05')->sole();
        $this->leader = User::factory()->create();
        $this->enrol($this->leader, $class, 'leader');
        $this->enrol(User::factory()->create(), $class, 'follower');
        $this->ana = User::factory()->create(['name' => 'Ana', 'locale' => 'en']);
        $this->bea = User::factory()->create(['name' => 'Bea']);
        $this->enrol($this->ana, $theirs, 'leader');
        $this->enrol($this->bea, $theirs, 'leader');
        $this->service = FakePushService::start();
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function enrol(User $student, DanceClass $class, string $role): void
    {
        Enrolment::query()->create(['user_id' => $student->id, 'dance_class_id' => $class->id, 'term_id' => $this->session->term_id, 'role' => $role]);
    }

    private function tell(User $user): void
    {
        app(Notices::class)->tell($user, new SpotOpened($this->session, 'leader'), NoticeGroup::Spots, 'open_spot', $this->session->starts_at);
    }

    public function test_a_student_turns_them_on_and_off_in_a_browser(): void
    {
        $this->actingAs($this->ana);
        $key = $this->getJson('/api/push')->assertOk()->assertJsonPath('enabled', true)->assertJsonPath('devices', [])->assertJsonPath('choices.1', ['group' => 'spots', 'push' => true, 'email' => false, 'can_be_off' => false])->json('key');
        $this->assertSame(65, strlen((string) base64_decode(strtr($key, '-_', '+/'))));
        $this->assertSame($key, $this->getJson('/api/push')->json('key'), 'Made only once.');

        $browser = $this->service->browser();
        $agent = ['User-Agent' => 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36'];
        $id = $this->postJson('/api/push/devices', $browser, $agent)->assertCreated()->assertJsonPath('data.name', 'Chrome · Android')->json('data.id');
        $this->assertSame($id, $this->postJson('/api/push/devices', $browser, $agent)->json('data.id'), 'The same browser again.');
        $shown = $this->getJson('/api/push')->assertJsonCount(1, 'devices')->getContent();
        $this->assertStringNotContainsString('fcm.googleapis.com', $shown);

        // Nobody takes someone else's device off.
        $this->actingAs($this->bea)->deleteJson("/api/push/devices/{$id}")->assertNoContent();
        $this->assertTrue(PushDevice::query()->whereKey($id)->exists());
        $this->actingAs($this->ana)->deleteJson("/api/push/devices/{$id}")->assertNoContent();
        $this->assertSame(0, PushDevice::query()->count());
    }

    public function test_logging_out_turns_them_off_in_that_browser(): void
    {
        $phone = $this->service->phoneOf($this->ana);
        $laptop = $this->service->phoneOf($this->ana, 'laptop');
        $hers = $this->service->phoneOf($this->bea, 'bea');

        $this->actingAs($this->ana)->postJson('/api/auth/logout', ['device' => $phone->id])->assertNoContent();
        $this->assertSame([$laptop->id, $hers->id], PushDevice::query()->orderBy('id')->pluck('id')->all());

        $this->actingAs($this->ana)->postJson('/api/auth/logout', ['device' => $hers->id])->assertNoContent();
        $this->assertTrue($hers->newQuery()->whereKey($hers->id)->exists(), 'Not hers to turn off.');
    }

    public function test_the_next_person_to_use_a_browser_takes_it_over(): void
    {
        $browser = $this->service->browser();
        $this->actingAs($this->ana)->postJson('/api/push/devices', $browser)->assertCreated();
        $this->actingAs($this->bea)->postJson('/api/push/devices', $browser)->assertCreated();

        $this->assertSame([$this->bea->id], PushDevice::query()->pluck('user_id')->all());
    }

    public function test_past_ten_devices_the_oldest_goes(): void
    {
        foreach (range(1, 11) as $n) {
            CarbonImmutable::setTestNow(now()->addMinute());
            $this->actingAs($this->ana)->postJson('/api/push/devices', $this->service->browser("phone-{$n}"))->assertCreated();
        }
        $this->assertSame(10, PushDevice::query()->count());
        $this->assertFalse(PushDevice::query()->where('endpoint', 'like', '%/phone-1')->exists());
    }

    /** @return array<string, array{string}> */
    public static function otherAddresses(): array
    {
        return array_map(fn (string $a) => [$a], array_combine($all = [
            'http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.example/fcm.googleapis.com', 'https://evilfcm.googleapis.com.example/x',
            'https://notfcm.googleapis.com/x', 'https://fcm.googleapis.com:8080/x', 'https://fcm.googleapis.com@10.0.0.1/x', 'https://me:pw@fcm.googleapis.com/x', 'file:///etc/passwd', 'https:///x',
        ], $all));
    }

    #[DataProvider('otherAddresses')]
    public function test_the_server_never_writes_to_any_other_address(string $address): void
    {
        $this->assertFalse(PushServices::knows($address));
        $this->actingAs($this->ana)->postJson('/api/push/devices', ['endpoint' => $address] + $this->service->browser())->assertJsonValidationErrors('endpoint');
    }

    public function test_the_services_of_every_browser_are_known(): void
    {
        foreach (['https://fcm.googleapis.com/wp/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-by3p.notify.windows.com/w/?token=x'] as $address) {
            $this->assertTrue(PushServices::knows($address), $address);
        }
    }

    public function test_keys_that_would_fail_later_are_refused(): void
    {
        $this->actingAs($this->ana);
        $browser = $this->service->browser();
        $notOnTheCurve = rtrim(strtr(base64_encode("\x04".str_repeat("\x01", 64)), '+/', '-_'), '=');
        foreach (['abc', '***', $notOnTheCurve] as $key) {
            $this->postJson('/api/push/devices', ['public_key' => $key] + $browser)->assertJsonValidationErrors('public_key');
        }
        $this->postJson('/api/push/devices', ['auth_token' => 'abc'] + $browser)->assertJsonValidationErrors('auth_token');
    }

    public function test_an_open_spot_goes_to_the_phone_and_not_by_email(): void
    {
        $this->ana->update(['locale' => 'es']);
        $this->service->phoneOf($this->ana);
        $this->service->phoneOf($this->ana, 'laptop');

        $this->tell($this->ana);
        $this->assertSame(1, app(PushQueue::class)->send());

        $said = [
            'title' => 'Hay una plaza para ti', 'body' => 'Hay una plaza de leader libre en Lindy hop Intermediate el martes 5 de enero, 19:00 (Big).',
            'lang' => 'es', 'navigate' => "https://classes.example.com/student/spots?session={$this->session->id}",
        ];
        $this->assertEquals([$said], $this->service->shown());
        $this->assertEquals([$said], $this->service->shown('laptop'));
        $sent = $this->service->requests[0];
        // Useless once the class has started: the service drops it then.
        $this->assertSame((string) (int) now()->diffInSeconds($this->session->starts_at), $sent->getHeaderLine('TTL'));
        $this->assertSame('high', $sent->getHeaderLine('Urgency'));
        $this->assertStringContainsString(app(PushKeys::class)->public(), $sent->getHeaderLine('Authorization'));
        $this->assertSame([0, 0], [PushMessage::query()->count(), OutboxMessage::query()->count()]);
    }

    public function test_a_late_absence_reaches_the_phones_in_the_same_moment(): void
    {
        foreach ([$this->ana, $this->bea] as $student) {
            SpotAlert::query()->create(['user_id' => $student->id, 'dance_class_id' => $this->session->dance_class_id]);
        }
        $this->service->phoneOf($this->ana);

        $this->actingAs($this->leader)->postJson("/api/student/sessions/{$this->session->id}/absence")->assertCreated();

        $this->assertSame('A leader spot is open in Lindy hop Intermediate on Tuesday 5 January, 19:00 (Big).', $this->service->shown()[0]['body']);
        Mail::assertSent(SpotOpened::class, 1);
        Mail::assertSent(SpotOpened::class, fn (SpotOpened $m) => $m->hasTo($this->bea->email));
        $this->assertSame(0, app(SpotAlerts::class)->run(), 'Once for each date.');
    }

    public function test_a_school_without_email_still_tells_the_phones(): void
    {
        config(['mail.default' => 'log']);
        foreach ([$this->ana, $this->bea] as $student) {
            SpotAlert::query()->create(['user_id' => $student->id, 'dance_class_id' => $this->session->dance_class_id]);
        }
        $this->actingAs($this->leader)->postJson("/api/student/sessions/{$this->session->id}/absence")->assertCreated();
        $this->assertSame(0, app(SpotAlerts::class)->run());

        $phone = $this->service->phoneOf($this->ana);
        $this->assertSame(1, app(SpotAlerts::class)->run(), 'Bea is told once there is a way to.');
        $this->service->answers[$phone->endpoint] = 410;
        app(PushQueue::class)->send();
        $this->assertSame(0, OutboxMessage::query()->count());
    }

    public function test_each_person_chooses_the_phone_email_or_both(): void
    {
        $this->service->phoneOf($this->ana);
        $this->actingAs($this->ana);
        $choose = fn (bool $push, bool $email) => $this->putJson('/api/push/choices', ['group' => 'spots', 'push' => $push, 'email' => $email]);

        $choose(true, true)->assertOk()->assertJsonPath('choices.1.email', true);
        $this->tell($this->ana);
        $this->assertSame([1, 1], [PushMessage::query()->count(), OutboxMessage::query()->count()]);

        $choose(false, true)->assertOk();
        $this->tell($this->ana->refresh());
        $this->assertCount(1, $this->service->shown(), 'The first one, not this one.');
        $this->assertSame([0, 2], [PushMessage::query()->count(), OutboxMessage::query()->count()]);

        $choose(false, false)->assertJsonValidationErrors('email');
        $this->putJson('/api/push/choices', ['group' => 'nothing', 'push' => true, 'email' => true])->assertJsonValidationErrors('group');
    }

    public function test_without_a_phone_or_with_them_off_at_the_school_it_goes_by_email(): void
    {
        $this->tell($this->bea);
        $this->assertSame([0, 1], [PushMessage::query()->count(), OutboxMessage::query()->count()]);

        // Switched off by the school while one was waiting.
        $this->service->phoneOf($this->ana);
        $this->tell($this->ana);
        $this->actingAs(User::factory()->manager()->create())->putJson('/api/manager/settings', ['push_enabled' => false])->assertOk()->assertJsonPath('push_enabled', false);
        app(PushQueue::class)->send();
        $this->assertSame([], $this->service->requests);
        $this->assertSame(2, OutboxMessage::query()->count());

        $this->actingAs($this->ana)->getJson('/api/push')->assertJsonPath('enabled', false)->assertJsonPath('key', null);
        $this->postJson('/api/push/devices', $this->service->browser())->assertForbidden()->assertJsonPath('switched_off', true);
        $this->postJson('/api/push/test')->assertForbidden()->assertJsonPath('switched_off', true);
    }

    public function test_a_phone_that_is_no_longer_there_is_forgotten_and_the_email_leaves(): void
    {
        $phone = $this->service->phoneOf($this->ana);
        $this->service->answers[$phone->endpoint] = 410;

        $this->tell($this->ana);
        app(PushQueue::class)->send();

        $this->assertSame([0, 0], [$this->ana->pushDevices()->count(), PushMessage::query()->count()]);
        $email = OutboxMessage::query()->sole();
        $this->assertSame(['open_spot', $this->ana->id], [$email->kind, $email->user_id]);
        $this->assertEquals($this->session->starts_at, $email->expires_at);
    }

    public function test_whoever_chose_both_ways_gets_a_single_email_when_the_phone_is_gone(): void
    {
        $phone = $this->service->phoneOf($this->ana);
        $this->service->answers[$phone->endpoint] = 410;
        $this->ana->update(['notice_choices' => ['spots' => ['push' => true, 'email' => true]]]);

        $this->tell($this->ana);
        app(PushQueue::class)->send();

        $this->assertSame([0, 1], [PushMessage::query()->count(), OutboxMessage::query()->count()]);
        // From now on the Notices page goes by the email alone.
        $this->assertSame([null], Notice::query()->pluck('push_message_id')->all());
    }

    public function test_one_phone_gone_and_another_that_takes_it_is_enough(): void
    {
        $old = $this->service->phoneOf($this->ana, 'old');
        $this->service->phoneOf($this->ana);
        $this->service->answers[$old->endpoint] = 404;

        $this->tell($this->ana);
        $this->assertSame(1, app(PushQueue::class)->send());
        $this->assertSame([1, 0], [$this->ana->pushDevices()->count(), OutboxMessage::query()->count()]);
    }

    public function test_a_service_that_is_down_is_tried_again_and_then_it_goes_by_email(): void
    {
        $phone = $this->service->phoneOf($this->ana);
        $this->service->answers[$phone->endpoint] = 503;
        $this->tell($this->ana);
        $queue = app(PushQueue::class);

        $this->assertSame(0, $queue->send());
        $this->assertSame(0, $queue->send(), 'Not before its next try.');
        $this->assertCount(1, $this->service->requests);

        CarbonImmutable::setTestNow(now()->addMinute());
        $this->service->answers[$phone->endpoint] = new RuntimeException('No route to host');
        $queue->send();
        $this->assertSame(0, OutboxMessage::query()->count());
        CarbonImmutable::setTestNow(now()->addMinutes(5));
        $queue->send();

        $this->assertCount(3, $this->service->requests);
        $this->assertSame([0, 1, 1], [PushMessage::query()->count(), OutboxMessage::query()->count(), PushDevice::query()->count()]);
    }

    public function test_too_late_or_about_a_deleted_class_nothing_is_sent(): void
    {
        $this->service->phoneOf($this->ana);
        $this->tell($this->ana);
        CarbonImmutable::setTestNow($this->session->starts_at);
        $this->assertSame(0, app(PushQueue::class)->send());

        app(Notices::class)->tell($this->ana, new SpotOpened($this->session, 'leader'), NoticeGroup::Spots, 'open_spot');
        $this->session->delete();
        $this->assertSame(0, app(PushQueue::class)->send());
        $this->assertSame([[], 0, 0], [$this->service->requests, PushMessage::query()->count(), OutboxMessage::query()->count()]);
    }

    public function test_while_some_are_leaving_nobody_else_sends_them_or_takes_one_back(): void
    {
        $this->service->phoneOf($this->ana);
        $this->tell($this->ana);
        $queue = app(PushQueue::class);
        // Another request is sending them.
        $sending = Cache::lock('push:sending', 30);
        $this->assertTrue($sending->get());

        $this->assertSame(0, $queue->send());
        // It may be on its way: not deleted, so whoever asks tells the person again instead.
        $this->assertFalse($queue->takeBack(PushMessage::query()->value('id')));
        $this->assertSame([[], 1], [$this->service->requests, PushMessage::query()->count()]);

        $sending->release();
        $this->assertSame(1, $queue->send());
    }

    public function test_news_that_cannot_be_read_goes_and_the_rest_still_leaves(): void
    {
        $this->service->phoneOf($this->ana);
        $this->service->phoneOf($this->bea, 'tablet');
        $this->tell($this->ana);
        // Written by a version that sealed it in another way, say.
        PushMessage::query()->update(['payload' => 'nothing this version can open']);
        $this->tell($this->bea);

        $this->assertSame(1, app(PushQueue::class)->send());
        $this->assertSame([0, 1, 0], [count($this->service->shown()), count($this->service->shown('tablet')), PushMessage::query()->count()]);
    }

    public function test_keys_that_cannot_be_used_send_the_news_by_email(): void
    {
        $this->service->phoneOf($this->ana);
        // The school's keys are damaged: nothing can be signed for any service.
        $this->mock(PushKeys::class)->shouldReceive('vapid')->andThrow(new RuntimeException('No key'));
        $this->tell($this->ana);

        // Like a service that is down: two more tries, then the email.
        foreach ([0, 1, 5] as $minutes) {
            CarbonImmutable::setTestNow(now()->addMinutes($minutes));
            $this->assertSame(0, app(PushQueue::class)->send());
        }

        $this->assertSame([], $this->service->requests);
        $this->assertSame(['open_spot'], OutboxMessage::query()->pluck('kind')->all());
    }

    public function test_many_people_are_told_in_one_go(): void
    {
        foreach (User::factory()->count(60)->create() as $n => $someone) {
            $this->service->phoneOf($someone, "phone-{$n}");
            $this->tell($someone);
        }
        $this->assertSame(60, app(PushQueue::class)->send());
        $this->assertCount(60, $this->service->requests);
    }

    public function test_a_test_notification_goes_to_every_device(): void
    {
        $gone = $this->service->phoneOf($this->ana, 'old');
        $this->service->phoneOf($this->ana);
        $this->service->answers[$gone->endpoint] = 410;
        $this->ana->update(['locale' => 'fr']);

        $this->actingAs($this->ana)->postJson('/api/push/test')->assertOk()->assertJsonPath('sent', 1);
        $this->assertSame('Ça marche', $this->service->shown()[0]['title']);
        $this->assertSame(1, $this->ana->pushDevices()->count());
    }

    public function test_a_browser_learns_that_its_old_address_is_gone_but_not_that_it_was_taken_off(): void
    {
        $gone = $this->service->phoneOf($this->ana);
        $this->service->answers[$gone->endpoint] = 410;
        $this->tell($this->ana);
        app(PushQueue::class)->send();

        $this->actingAs($this->ana)->getJson('/api/push')->assertJsonPath('devices', [])->assertJsonPath('gone', [$gone->id]);
        $this->actingAs($this->bea)->getJson('/api/push')->assertJsonPath('gone', []);
        // Back at the same address, it is the same device.
        $this->service->answers = [];
        $this->actingAs($this->ana)->postJson('/api/push/devices', $this->service->browser())->assertCreated()->assertJsonPath('data.id', $gone->id);
        $this->getJson('/api/push')->assertJsonPath('devices.0.id', $gone->id)->assertJsonPath('gone', []);

        // Taken off from another device, or forgotten after a new password: it stays off.
        PushDevice::query()->update(['gone_at' => now()]);
        $this->deleteJson("/api/push/devices/{$gone->id}")->assertNoContent();
        $this->getJson('/api/push')->assertJsonPath('gone', []);

        $old = $this->service->phoneOf($this->ana);
        $old->update(['gone_at' => now()->subDays(89)]);
        $this->assertSame(0, PushDevices::prune());
        $old->update(['gone_at' => now()->subDays(91)]);
        $this->assertSame(1, PushDevices::prune());
    }

    public function test_after_a_new_password_or_leaving_the_school_no_device_gets_them(): void
    {
        $this->service->phoneOf($this->ana);
        $this->actingAs($this->ana)->putJson('/api/profile/password', ['current_password' => 'password', 'password' => 'N3w-pass!word', 'password_confirmation' => 'N3w-pass!word'])->assertNoContent();
        $this->assertSame(0, PushDevice::query()->count());

        $this->service->phoneOf($this->bea);
        $this->bea->update(['active' => false]);
        $this->assertSame(0, PushDevice::query()->count());
    }

    public function test_two_people_at_once_are_given_the_same_key(): void
    {
        $first = null;
        $this->someoneElseFirst('settings', function () use (&$first) {
            $first = app(PushKeys::class)->public();
        });
        $second = app(PushKeys::class)->public();

        $this->assertNotNull($first);
        $this->assertSame($first, $second);
        $this->assertSame($first, Setting::query()->value('push_public_key'));
    }

    public function test_with_another_app_key_there_are_new_keys_and_everyone_turns_them_on_again(): void
    {
        $old = app(PushKeys::class)->public();
        $this->service->phoneOf($this->ana);
        Setting::query()->toBase()->update(['push_private_key' => 'written with another key']);
        Setting::forget();

        $this->assertNotSame($old, app(PushKeys::class)->public());
        $this->assertSame(0, PushDevice::query()->count());
    }

    public function test_a_copy_put_back_brings_no_device_back(): void
    {
        config(['dance.backup_path' => sys_get_temp_dir().'/dm-'.uniqid()]);
        $this->service->phoneOf($this->ana);
        $copy = app(DatabaseBackup::class)->create('manual');
        $this->assertStringNotContainsString('push_devices', (string) gzdecode((string) file_get_contents(config('dance.backup_path').'/'.$copy)));

        $this->actingAs(User::factory()->manager()->create())->postJson("/api/manager/system/backups/{$copy}/restore", ['current_password' => 'password'])->assertOk();
        $this->assertSame(0, PushDevice::query()->count());
        File::deleteDirectory(config('dance.backup_path'));
    }

    public function test_health_says_when_the_hosting_closes_the_way(): void
    {
        $this->actingAs(User::factory()->manager()->create());
        $check = fn () => collect($this->getJson('/api/manager/system/health')->assertOk()->json('checks'))->firstWhere('key', 'push');
        Http::fake(['web.push.apple.com/*' => fn () => throw new ConnectionException('Timed out'), '*' => Http::response('', 404)]);

        $this->assertSame(['key' => 'push', 'state' => 'warn', 'detail' => ['services' => ['Apple']]], $check());
        Setting::current()->update(['push_enabled' => false]);
        $this->assertNull($check());
    }

    public function test_the_public_demo_has_none(): void
    {
        config(['dance.demo_mode' => true]);
        $this->assertFalse(PushDevices::enabled());
    }

    public function test_devices_have_a_name_people_recognise(): void
    {
        $names = [
            'Chrome · Android' => 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36',
            'Samsung Internet · Android' => 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36',
            'iPhone' => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
            'Edge · Windows' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36 Edg/150.0.0.0',
            'Firefox · Linux' => 'Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0',
            'Safari · Mac' => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15',
            '?' => '',
        ];
        foreach ($names as $name => $agent) {
            $this->assertSame($name, DeviceName::from($agent));
        }
    }

    public function test_the_settings_say_how_many_have_them_on(): void
    {
        $manager = User::factory()->manager()->create();
        [$ana, $left] = [User::factory()->create(), User::factory()->create(['active' => false])];
        User::factory()->create();
        User::factory()->create(['invited_at' => now()]);
        $this->service->phoneOf($ana);
        $this->service->phoneOf($ana, 'laptop');
        $this->service->phoneOf($left, 'old');
        $this->actingAs($manager)->getJson('/api/manager/settings')->assertOk()->assertJsonPath('push_people', ['on' => 1, 'of' => User::query()->where('active', true)->count() - 1]);
    }
}
