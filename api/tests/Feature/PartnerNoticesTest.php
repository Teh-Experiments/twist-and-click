<?php

namespace Tests\Feature;

use App\Mail\PartnerNews;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\Term;
use App\Support\Mail\Outbox;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;

/** What a student is told about their partner's absences, on screen and by email. */
class PartnerNoticesTest extends CouplesTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
    }

    private function lastMail(): PartnerNews
    {
        return Mail::sent(PartnerNews::class)->last();
    }

    private function partnerOfBenOn(string $date): ?array
    {
        return $this->actingAs($this->ben)->getJson("/api/student/sessions?from={$date}&to={$date}")->assertOk()->json('data.0.partner');
    }

    public function test_the_partner_hears_of_an_absence_and_of_its_withdrawal(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $this->assertSame(['name' => 'Ana', 'coming' => true], $this->partnerOfBenOn('2027-01-12'));

        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$session->id}/absence")->assertCreated();
        $this->assertSame(['name' => 'Ana', 'coming' => false], $this->partnerOfBenOn('2027-01-12'));
        $this->assertTrue($this->partnerOfBenOn('2027-01-19')['coming']);
        $mail = OutboxMessage::query()->where('kind', 'partner')->sole();
        $this->assertSame($this->ben->id, $mail->user_id);
        $this->assertStringStartsWith("Ana can't come: Lindy hop Beginners on ", $mail->subject);
        // Useless once the class has started.
        $this->assertTrue($mail->expires_at->equalTo($session->starts_at));

        $this->actingAs($this->ana)->deleteJson("/api/student/sessions/{$session->id}/absence")->assertNoContent();
        $this->assertTrue($this->partnerOfBenOn('2027-01-12')['coming']);
        $this->assertStringStartsWith('Ben: Ana can come: ', $this->mails()[1]);

        // Ben is still expected: the teacher and the managers see who is missing.
        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$session->id}/absence")->assertCreated();
        $ben = collect($this->actingAs($this->manager)->getJson("/api/manager/sessions/{$session->id}")->assertOk()->json('data.students'))->firstWhere('name', 'Ben');
        $this->assertSame(['Ana', false], [$ben['partner']['name'], $ben['partner']['coming']]);
    }

    public function test_a_partner_who_is_not_coming_either_or_does_not_want_to_know_is_not_written_to(): void
    {
        $this->actingAs($this->ben)->putJson('/api/push/choices', ['group' => 'partner', 'push' => false, 'email' => false])->assertOk();
        $this->actingAs($this->ana)->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/absence')->assertCreated();
        $this->assertSame([], $this->mails());
        // Still on screen.
        $this->assertFalse($this->partnerOfBenOn('2027-01-12')['coming']);

        $this->actingAs($this->ben)->putJson('/api/push/choices', ['group' => 'partner', 'push' => true, 'email' => false])->assertOk();
        $this->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-19')->id.'/absence')->assertCreated();
        $this->assertCount(1, $this->mails()); // Ana hears of it
        $this->actingAs($this->ana)->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-19')->id.'/absence')->assertCreated();
        $this->assertCount(1, $this->mails());
    }

    public function test_managers_notes_count_before_the_class_and_no_shows_stay_private(): void
    {
        $soon = $this->sessionOn('2027-01-12');
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$soon->id}/absences", ['user_id' => $this->ana->id, 'late' => false])->assertCreated();
        $this->assertCount(1, $this->mails());

        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $held = $this->sessionOn('2027-01-19');
        $this->actingAs($this->manager)->postJson("/api/manager/sessions/{$held->id}/absences", ['user_id' => $this->ana->id, 'late' => true])->assertCreated();
        $this->assertCount(1, $this->mails());
        $this->assertSame(['name' => 'Ana', 'coming' => null], $this->partnerOfBenOn('2027-01-19'));
    }

    public function test_a_pause_tells_the_dates_and_never_the_reason(): void
    {
        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-01-18', 'ends_on' => '2027-01-31', 'reason' => 'Broken ankle'])->assertCreated();
        $this->assertSame(['Ben: Ana will be away for a while'], $this->mails());
        $html = $this->lastMail()->render();
        $this->assertStringContainsString('from 18 January to 31 January', $html);
        $this->assertStringNotContainsString('ankle', $html);
        $this->assertFalse($this->partnerOfBenOn('2027-01-26')['coming']);
        $this->assertTrue($this->partnerOfBenOn('2027-02-02')['coming']);

        // No class of theirs on those dates: nothing to tell.
        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ben->id}/pauses", ['starts_on' => '2027-02-03', 'ends_on' => '2027-02-04'])->assertCreated();
        $this->assertCount(1, $this->mails());
    }

    public function test_a_pause_into_the_next_term_is_one_email_per_class(): void
    {
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->ana, 'follower', term: $spring);
        $this->enrol($this->ben, 'leader', term: $spring);
        app(Couples::class)->link($this->lindy, $spring, $this->ana, $this->ben);

        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-02-15', 'ends_on' => '2027-03-15'])->assertCreated();
        $this->assertSame(['Ben: Ana will be away for a while'], $this->mails());
    }

    public function test_the_emails_read_well_in_both_languages(): void
    {
        $this->ben->forceFill(['locale' => 'es'])->save();
        $this->actingAs($this->ana)->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/absence')->assertCreated();
        $mail = $this->lastMail();
        $this->assertSame('es', $mail->locale);
        $html = $mail->render();
        $this->assertStringContainsString('Ana', $html);
        $this->assertStringNotContainsString('partner_', $html);
        $this->assertStringNotContainsString(':deadline', $html);
    }

    public function test_changing_their_mind_over_and_over_is_one_email(): void
    {
        $url = '/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/absence';
        $this->actingAs($this->ana);
        for ($i = 0; $i < 5; $i++) {
            $this->postJson($url)->assertCreated();
            $this->deleteJson($url)->assertNoContent();
        }
        // Ben has heard that she can't come: that she can waits ten minutes, in case it changes again.
        Mail::assertSent(PartnerNews::class, 1);
        CarbonImmutable::setTestNow('2027-01-11 10:11:00');
        app(Outbox::class)->send();
        Mail::assertSent(PartnerNews::class, 2);
        $this->assertSame('back', $this->lastMail()->news);
        app(Outbox::class)->send();
        Mail::assertSent(PartnerNews::class, 2);
    }

    public function test_an_email_that_never_left_is_not_followed_by_another(): void
    {
        Setting::current()->update(['mail_hourly_limit' => 0]);
        $url = '/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/absence';
        $this->actingAs($this->ana)->postJson($url)->assertCreated();
        $this->assertCount(1, $this->mails());
        $this->deleteJson($url)->assertNoContent();
        $this->assertSame([], $this->mails());
    }

    public function test_dates_the_partner_knows_about_are_not_told_again(): void
    {
        $first = $this->sessionOn('2027-01-12')->id;
        $rest = [$this->sessionOn('2027-01-19')->id, $this->sessionOn('2027-01-26')->id];
        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$first}/absence")->assertCreated();
        $this->deleteJson("/api/student/sessions/{$first}/absence")->assertNoContent();
        $this->postJson('/api/student/absences', ['session_ids' => [$first, ...$rest]])->assertCreated();
        $this->assertCount(2, $this->mails());
        $this->assertSame(['2027-01-19', '2027-01-26'], $this->lastMail()->dates);
    }

    public function test_a_student_can_only_cause_so_many_emails_a_day(): void
    {
        $sessions = [$this->sessionOn('2027-01-12')->id, $this->sessionOn('2027-01-19')->id, $this->sessionOn('2027-01-26')->id];
        $this->actingAs($this->ana);
        for ($i = 0; $i < 10; $i++) {
            foreach ($sessions as $id) {
                $i % 2 ? $this->deleteJson("/api/student/sessions/{$id}/absence") : $this->postJson("/api/student/sessions/{$id}/absence");
            }
            CarbonImmutable::setTestNow(CarbonImmutable::now()->addMinutes(11));
            app(Outbox::class)->send();
        }
        Mail::assertSent(PartnerNews::class, 20);
    }

    public function test_the_partner_hears_when_a_pause_changes_or_is_deleted(): void
    {
        $this->actingAs($this->manager);
        $id = $this->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-01-18', 'ends_on' => '2027-01-31'])->json('data.id');
        CarbonImmutable::setTestNow('2027-01-15 10:00:00');

        // The reason, or days without a class of theirs: nothing new for Ben.
        $this->putJson("/api/manager/pauses/{$id}", ['starts_on' => '2027-01-18', 'ends_on' => '2027-01-31', 'reason' => 'Ankle'])->assertOk();
        $this->assertCount(1, $this->mails());

        $this->putJson("/api/manager/pauses/{$id}", ['starts_on' => '2027-01-18', 'ends_on' => '2027-02-10'])->assertOk();
        $this->assertCount(2, $this->mails());
        CarbonImmutable::setTestNow('2027-01-15 10:11:00');
        app(Outbox::class)->send();
        $this->assertStringContainsString('from 18 January to 10 February', $this->lastMail()->render());

        // Weeks later the first news is long forgotten: Ben still has to hear.
        Cache::flush();
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->assertSame('Ben: Ana will be in Lindy hop Beginners after all', $this->mails()[2]);
        $this->assertStringContainsString('from Tuesday 19 January', $this->lastMail()->render());
    }

    public function test_a_pause_taken_back_before_its_email_left_tells_nothing(): void
    {
        Setting::current()->update(['mail_hourly_limit' => 0]);
        $id = $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-01-18'])->json('data.id');
        $this->assertCount(1, $this->mails());
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->assertSame([], $this->mails());
    }

    /** @return list<string> the emails that left, as text */
    private function texts(): array
    {
        return Mail::sent(PartnerNews::class)->map(fn (PartnerNews $m) => $m->news.' '.trim($m->awayFrom.' '.$m->session?->date->toDateString()))->all();
    }

    private function at(string $time): void
    {
        CarbonImmutable::setTestNow($time);
        app(Outbox::class)->send();
    }

    private function pause(string $from, ?string $to): int
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => $from, 'ends_on' => $to])->assertCreated()->json('data.id');
    }

    public function test_each_of_several_pauses_is_told_on_its_own(): void
    {
        $january = $this->pause('2027-01-18', '2027-01-24');
        $february = $this->pause('2027-02-01', '2027-02-07');
        $this->pause('2027-02-15', '2027-02-21');
        $this->at('2027-01-11 11:00:00');
        $this->assertSame(['paused 2027-01-18', 'paused 2027-02-01', 'paused 2027-02-15'], $this->texts());

        $this->deleteJson("/api/manager/pauses/{$january}")->assertNoContent();
        $this->at('2027-01-11 12:00:00');
        // Back on the days of January only: she is still away in February.
        $this->assertSame('2027-01-19', $this->lastMail()->session->date->toDateString());
        $this->assertStringContainsString('still be away from 1 February to 7 February', $this->lastMail()->render());

        $this->deleteJson("/api/manager/pauses/{$february}")->assertNoContent();
        $this->at('2027-01-11 13:00:00');
        $this->assertCount(5, $this->texts());
        $this->assertSame('2027-02-02', $this->lastMail()->session->date->toDateString());
    }

    public function test_a_pause_deleted_and_typed_again_is_the_same_one(): void
    {
        $id = $this->pause('2027-01-18', '2027-01-24');
        $this->at('2027-01-11 11:00:00');
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $id = $this->pause('2027-01-18', '2027-01-24');
        $this->at('2027-01-11 11:05:00');
        // With other dates, only the new ones are told.
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $id = $this->pause('2027-01-18', '2027-01-31');
        $this->at('2027-01-11 12:00:00');
        $this->assertSame(['paused 2027-01-18', 'paused 2027-01-18'], $this->texts());

        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->at('2027-01-11 13:00:00');
        $this->assertCount(3, $this->texts());
    }

    public function test_nobody_is_said_to_be_back_on_a_day_they_will_not_come(): void
    {
        [$first, $second] = [$this->sessionOn('2027-01-19'), $this->sessionOn('2027-01-26')];
        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$first->id}/absence")->assertCreated();
        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$second->id}/absence")->assertCreated();
        $id = $this->pause('2027-01-18', '2027-02-07');
        $this->at('2027-01-11 11:00:00');
        $this->assertCount(3, $this->texts());
        // Her notice for a day of the pause, taken back: she is still away.
        $this->actingAs($this->ana)->deleteJson("/api/student/sessions/{$second->id}/absence")->assertNoContent();
        $this->at('2027-01-11 12:00:00');
        $this->assertCount(3, $this->texts());

        // The first day has a notice of hers and the second is off, so she is back on the third.
        $second->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->actingAs($this->manager)->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->at('2027-01-11 13:00:00');
        $this->assertSame('2027-02-02', $this->lastMail()->session->date->toDateString());

        // Nor for a class that is off.
        $first->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->actingAs($this->ana)->deleteJson("/api/student/sessions/{$first->id}/absence");
        $this->at('2027-01-11 14:00:00');
        $this->assertCount(4, $this->texts());
    }

    public function test_a_pause_that_is_over_tells_nothing_when_deleted(): void
    {
        $id = $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-01-04', 'ends_on' => '2027-01-10'])->json('data.id');
        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->assertSame([], $this->mails());
    }

    public function test_a_day_two_pauses_cover_is_not_one_they_are_back_on(): void
    {
        $id = $this->pause('2027-01-18', '2027-01-31');
        // From before the school's app refused two pauses on the same days.
        $this->ana->pauses()->create(['starts_on' => '2027-01-18', 'ends_on' => '2027-01-24']);
        $this->at('2027-01-11 11:00:00');

        $this->deleteJson("/api/manager/pauses/{$id}")->assertNoContent();
        $this->at('2027-01-11 12:00:00');
        $this->assertSame('2027-01-26', $this->lastMail()->session->date->toDateString());
    }
}
