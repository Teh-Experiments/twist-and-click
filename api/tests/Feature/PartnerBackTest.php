<?php

namespace Tests\Feature;

use App\Mail\PartnerNews;
use App\Models\ClassCouple;
use App\Models\OutboxMessage;
use App\Support\Mail\Outbox;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;

/**
 * "Your partner can come after all" leaves ten minutes later. What can happen
 * meanwhile: Ben must not hear that Ana is coming when she is not any more.
 */
class PartnerBackTest extends CouplesTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
    }

    private function url(string $date): string
    {
        return "/api/student/sessions/{$this->sessionOn($date)->id}/absence";
    }

    /** Ana can't come on the 12th, Ben hears of it, and then she can: that waits. */
    private function takesItBack(): void
    {
        $this->actingAs($this->ana)->postJson($this->url('2027-01-12'))->assertCreated();
        $this->assertSame(['absent'], $this->told());
        $this->deleteJson($this->url('2027-01-12'))->assertNoContent();
        $this->assertSame(['absent'], $this->told());
        $this->actingAs($this->manager);
    }

    private function later(string $time = '2027-01-11 10:11:00'): void
    {
        CarbonImmutable::setTestNow($time);
        app(Outbox::class)->send();
    }

    /** @return list<string> the news that left */
    private function told(): array
    {
        return Mail::sent(PartnerNews::class)->map(fn (PartnerNews $m) => $m->news)->all();
    }

    private function pause(string $from, string $to): int
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => $from, 'ends_on' => $to])->assertCreated()->json('data.id');
    }

    public function test_it_is_told_when_nothing_changes(): void
    {
        $this->takesItBack();
        $this->later();
        $this->assertSame(['absent', 'back'], $this->told());
    }

    public function test_not_when_a_pause_was_added_meanwhile(): void
    {
        $this->takesItBack();
        $this->pause('2027-01-11', '2027-01-17');
        $this->later();
        $this->assertSame(['absent', 'paused'], $this->told());
        $dropped = OutboxMessage::query()->where('subject', 'like', 'Ana can come%')->sole();
        $this->assertSame([OutboxMessage::EXPIRED, ''], [$dropped->status, $dropped->payload]);
    }

    public function test_not_when_the_class_was_cancelled_meanwhile(): void
    {
        $this->takesItBack();
        $this->patchJson("/api/manager/sessions/{$this->sessionOn('2027-01-12')->id}", ['status' => 'cancelled'])->assertOk();
        $this->later();
        $this->assertSame(['absent'], $this->told());
    }

    public function test_not_when_the_student_left_the_class_or_the_partner_meanwhile(): void
    {
        $this->takesItBack();
        $this->deleteJson('/api/manager/couples/'.$this->lindyCouple())->assertNoContent();
        $this->later();
        $this->assertSame(['absent'], $this->told());
    }

    private function lindyCouple(): int
    {
        return (int) ClassCouple::query()->where('dance_class_id', $this->lindy->id)->value('id');
    }

    public function test_what_was_not_sent_is_told_if_it_is_true_again(): void
    {
        $this->takesItBack();
        $session = $this->sessionOn('2027-01-12');
        $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'cancelled', 'notify' => false])->assertOk();
        $this->later();
        $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'scheduled', 'notify' => false])->assertOk();
        // For Ben she is still away: a new notice says nothing new, taking it back does.
        $this->actingAs($this->ana)->postJson($this->url('2027-01-12'))->assertCreated();
        $this->assertSame(['absent'], $this->told());
        $this->deleteJson($this->url('2027-01-12'))->assertNoContent();
        $this->later('2027-01-11 10:30:00');
        $this->assertSame(['absent', 'back'], $this->told());
    }

    public function test_after_a_pause_the_first_day_is_one_she_still_comes_to(): void
    {
        $id = $this->pause('2027-01-11', '2027-01-20');
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->actingAs($this->ana)->postJson($this->url('2027-01-12'))->assertCreated();
        $this->later();
        $this->assertSame(['paused', 'absent', 'unpaused'], $this->told());
        $this->assertSame('2027-01-19', Mail::sent(PartnerNews::class)->last()->session->date->toDateString());
    }

    public function test_after_a_pause_nothing_is_told_when_no_day_of_it_is_left(): void
    {
        $id = $this->pause('2027-01-11', '2027-01-17');
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->actingAs($this->ana)->postJson($this->url('2027-01-12'))->assertCreated();
        $this->later();
        // The 19th was never part of it.
        $this->assertSame(['paused', 'absent'], $this->told());
    }

    public function test_an_email_waiting_since_before_the_update_still_leaves(): void
    {
        $news = new PartnerNews('back', 'Ana', $this->lindy, $this->sessionOn('2027-01-12'));
        app(Outbox::class)->add($this->ben, $news, 'partner');
        $this->later();
        $this->assertSame(['back'], $this->told());
    }
}
