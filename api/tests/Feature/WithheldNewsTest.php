<?php

namespace Tests\Feature;

use App\Mail\PartnerNews;
use App\Models\PushMessage;
use App\Support\Mail\Outbox;
use App\Support\Push\PushQueue;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Tests\Support\FakePushService;
use Tests\Support\SmallSchoolTestCase;

/** News that is no longer true when its turn comes (LooksAgain) is not sent, and the app doesn't say it either. */
class WithheldNewsTest extends SmallSchoolTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->enrol($this->ana, 'follower');
    }

    public function test_news_that_was_not_sent_is_not_on_the_notices_page(): void
    {
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        $date = $this->sessionOn('2027-01-12');
        // Ana can't come, and Ben hears of it. Then she can after all: that waits ten minutes.
        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$date->id}/absence")->assertCreated();
        $this->deleteJson("/api/student/sessions/{$date->id}/absence")->assertNoContent();
        // Meanwhile the school cancels the class.
        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$date->id}", ['status' => 'cancelled', 'notify' => false])->assertOk();

        CarbonImmutable::setTestNow('2027-01-11 10:11:00');
        app(Outbox::class)->send();

        $this->assertSame(['absent'], Mail::sent(PartnerNews::class)->map(fn (PartnerNews $m) => $m->news)->all());
        $this->actingAs($this->ben)->getJson('/api/notices')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_a_phone_that_never_heard_that_a_class_was_off_does_not_hear_that_it_is_back_on(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $service = FakePushService::start();
        $service->phoneOf($this->ana);
        $this->actingAs($this->ana)->putJson('/api/push/choices', ['group' => 'classes', 'push' => true, 'email' => false])->assertOk();
        $date = $this->sessionOn('2027-01-12');

        // Another request is sending notifications, so the first one can't be taken back.
        $sending = Cache::lock('push:sending', 30);
        $this->assertTrue($sending->get());
        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$date->id}", ['status' => 'cancelled', 'notify' => true])->assertOk();
        $this->patchJson("/api/manager/sessions/{$date->id}", ['status' => 'scheduled', 'notify' => true])->assertOk();
        $this->assertSame(2, PushMessage::query()->count());
        $sending->release();
        app(PushQueue::class)->send();

        $this->assertSame([], $service->shown());
        $this->actingAs($this->ana)->getJson('/api/notices')->assertOk()->assertJsonCount(0, 'data');
    }
}
