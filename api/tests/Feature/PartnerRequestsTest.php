<?php

namespace Tests\Feature;

use App\Mail\PartnerNews;
use App\Models\Enrolment;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\PartnerRequest;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Partners\PartnerRequests;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** Students ask for a partner; the partner accepts and a manager approves. */
class PartnerRequestsTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        $this->enrol($this->ana, 'follower');
    }

    private function ask(User $who, string $email)
    {
        return $this->actingAs($who)->postJson('/api/student/partner-requests', [
            'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'email' => $email,
        ]);
    }

    public function test_a_request_accepted_and_approved_enrols_and_links_the_partner(): void
    {
        $id = $this->ask($this->ana, ' BEN@example.com ')->assertCreated()->assertJsonPath('data.status', 'pending')->json('data.id');
        $this->assertSame(['Ben: Ana wants to be your partner in Lindy hop Beginners'], $this->mails());

        $this->actingAs($this->ben)->getJson('/api/student/partner-requests')->assertOk()
            ->assertJsonPath('received.0.from', 'Ana')->assertJsonPath('sent', []);
        $this->actingAs($this->eva)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertNotFound();
        $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertJsonPath('attention.partner_requests', 0);
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk()->assertJsonPath('data.status', 'accepted');
        $this->getJson('/api/student/partner-requests')->assertJsonPath('received', [])
            ->assertJsonPath('accepted.0.from', 'Ana')->assertJsonPath('accepted.0.status', 'accepted');

        $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertJsonPath('attention.partner_requests', 1);
        $this->getJson('/api/manager/partner-requests')->assertOk()
            ->assertJsonPath('data.0.student.name', 'Ana')->assertJsonPath('data.0.role', 'follower')
            ->assertJsonPath('data.0.partner.name', 'Ben')->assertJsonPath('data.0.partner_role', 'leader')
            ->assertJsonPath('data.0.partner_in_class', false);
        $this->postJson("/api/manager/partner-requests/{$id}/approve")->assertCreated();

        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners());
        $this->assertSame('leader', Enrolment::query()->where('user_id', $this->ben->id)->sole()->role->value);
        $this->assertCount(3, $this->mails()); // the question, and one each: you are linked
        $this->assertSame(0, PartnerRequest::query()->count());
        $this->ask($this->ana, 'eva@example.com')->assertStatus(422)->assertJsonPath('message', 'You already have a partner in this class.');
    }

    public function test_only_one_request_for_a_class_can_be_accepted(): void
    {
        $this->enrol($this->eva, 'follower');
        $first = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $second = $this->ask($this->eva, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$first}", ['accept' => true])->assertOk();
        $this->putJson("/api/student/partner-requests/{$second}", ['accept' => true])->assertStatus(422)
            ->assertJsonPath('message', 'You have already agreed to dance with someone else in this class. A manager still has to confirm it.');
        // They can still say no, or yes once the first one is turned down.
        $this->actingAs($this->manager)->deleteJson("/api/manager/partner-requests/{$first}")->assertSuccessful();
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$second}", ['accept' => true])->assertOk();
    }

    public function test_someone_whose_own_request_was_accepted_cannot_accept_another(): void
    {
        $this->enrol($this->ben, 'leader');
        $own = $this->ask($this->ben, 'eva@example.com')->json('data.id');
        $this->actingAs($this->eva)->putJson("/api/student/partner-requests/{$own}", ['accept' => true])->assertOk();
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertStatus(422);
        $this->putJson("/api/student/partner-requests/{$id}", ['accept' => false])->assertOk();
    }

    public function test_an_answer_from_a_page_opened_before_the_request_was_settled_changes_nothing(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $stale = PartnerRequest::query()->findOrFail($id);
        $requests = app(PartnerRequests::class);
        $requests->answer(PartnerRequest::query()->findOrFail($id), $this->ben, false);

        // Accepting what was already declined, and approving it, read the saved status.
        foreach ([fn () => $requests->answer($stale, $this->ben, true), fn () => $requests->approve($stale, null, null)] as $late) {
            try {
                $late();
                $this->fail('A request already declined was answered again.');
            } catch (HttpException $e) {
                $this->assertContains($e->getStatusCode(), [404, 422]);
            }
        }
        $this->assertSame('declined', PartnerRequest::query()->sole()->status->value);
        $this->assertSame(['Ana' => null], $this->partners());
    }

    public function test_a_school_that_links_partners_itself_takes_no_new_requests(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->getJson('/api/session')->assertJsonPath('school.partner_requests', true);

        $this->actingAs($this->manager)->putJson('/api/manager/settings', [
            'school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en', 'partner_requests_enabled' => false,
        ])->assertOk()->assertJsonPath('partner_requests_enabled', false);

        $this->enrol($this->eva, 'leader');
        $this->ask($this->eva, 'ben@example.com')->assertForbidden()->assertJsonPath('message', 'At this school, the school itself links partners.')->assertJsonPath('switched_off', true);
        $this->getJson('/api/session')->assertJsonPath('school.partner_requests', false);

        // The ones already sent carry on, and managers still link whoever they want.
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/{$id}/approve")->assertCreated();
        $this->assertEquals(['Ana' => 'Ben', 'Ben' => 'Ana', 'Eva' => null], $this->partners());
    }

    public function test_nobody_learns_whether_an_address_is_a_students(): void
    {
        $known = $this->ask($this->ana, 'ben@example.com')->assertCreated()->json('data');
        $this->actingAs($this->ana)->deleteJson("/api/student/partner-requests/{$known['id']}")->assertNoContent();
        $unknown = $this->ask($this->ana, 'nobody@example.com')->assertCreated()->json('data');
        $this->assertSame(array_diff_key($known, ['id' => 0, 'partner_email' => 0]), array_diff_key($unknown, ['id' => 0, 'partner_email' => 0]));

        // A manager sees that there is nobody to approve yet, until they join.
        $this->actingAs($this->manager)->getJson('/api/manager/partner-requests')->assertJsonPath('data.0.partner', null);
        $this->postJson("/api/manager/partner-requests/{$unknown['id']}/approve")->assertStatus(422);
        User::factory()->create(['name' => 'Nora', 'email' => 'Nobody@example.com']);
        $this->getJson('/api/manager/partner-requests')->assertJsonPath('data.0.partner.name', 'Nora');
        $this->postJson("/api/manager/partner-requests/{$unknown['id']}/approve", ['role' => 'both'])->assertCreated();
        $this->assertSame(['Ana' => 'Nora', 'Nora' => 'Ana'], $this->partners());
    }

    public function test_a_request_follows_the_partner_to_their_new_address(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson('/api/profile', [
            'name' => 'Ben', 'email' => 'ben@new.example', 'current_password' => 'password',
        ])->assertOk();

        $this->getJson('/api/student/partner-requests')->assertJsonPath('received.0.id', $id);
        // Whoever asked still sees only the address they typed.
        $this->actingAs($this->ana)->getJson('/api/student/partner-requests')
            ->assertJsonPath('sent.0.partner_email', 'ben@example.com')->assertJsonPath('sent.0.status', 'pending');
        // Someone else who takes the old address does not get Ben's request.
        $this->actingAs($this->manager)->putJson("/api/manager/students/{$this->eva->id}", ['name' => 'Eva', 'email' => 'ben@example.com'])->assertOk();
        $this->actingAs($this->eva->refresh())->getJson('/api/student/partner-requests')->assertJsonPath('received', []);
        $this->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertNotFound();

        $this->actingAs($this->ben->refresh())->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk()->assertJsonPath('data.status', 'accepted');
    }

    public function test_a_request_can_be_declined_taken_back_or_turned_down(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->ask($this->ana, 'eva@example.com')->assertStatus(422)->assertJsonPath('message', 'You have already asked someone for this class. Take that request back first.');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => false])->assertOk();
        $this->actingAs($this->ana)->getJson('/api/student/partner-requests')->assertJsonPath('sent.0.status', 'declined');
        // Hiding the answer does not let her ask again.
        $this->actingAs($this->eva)->deleteJson("/api/student/partner-requests/{$id}")->assertNotFound();
        $this->actingAs($this->ana)->deleteJson("/api/student/partner-requests/{$id}")->assertNoContent();
        $this->getJson('/api/student/partner-requests')->assertJsonPath('sent', []);
        $this->ask($this->ana, 'ben@example.com')->assertStatus(422)->assertJsonPath('message', 'This person has already declined.');

        $id = $this->ask($this->ana, 'eva@example.com')->assertCreated()->json('data.id');
        $this->actingAs($this->manager)->deleteJson("/api/manager/partner-requests/{$id}")->assertNoContent();
        $this->getJson('/api/manager/partner-requests')->assertJsonPath('data', []);
        $this->deleteJson("/api/manager/partner-requests/{$id}")->assertStatus(422);
        $this->postJson("/api/manager/partner-requests/{$id}/approve")->assertStatus(422);
        $this->actingAs($this->eva)->getJson('/api/student/partner-requests')->assertJsonPath('received', []);
        $this->actingAs($this->ana)->getJson('/api/student/partner-requests')->assertJsonPath('sent.0.status', 'rejected');
    }

    public function test_the_partner_hears_when_a_request_is_withdrawn_once_a_day(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
        $this->actingAs($this->ana)->deleteJson("/api/student/partner-requests/{$id}")->assertNoContent();
        $told = ['Ben: Ana wants to be your partner in Lindy hop Beginners', 'Ben: Ana no longer asks to be your partner in Lindy hop Beginners'];
        $this->assertSame($told, $this->mails());

        // Asking and withdrawing again fills nobody's inbox, and an address that is nobody's looks the same.
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->deleteJson("/api/student/partner-requests/{$id}")->assertNoContent();
        $id = $this->ask($this->ana, 'nobody@example.com')->json('data.id');
        $this->deleteJson("/api/student/partner-requests/{$id}")->assertNoContent();
        $this->assertSame($told, $this->mails());
    }

    public function test_a_request_sent_again_later_is_told_again(): void
    {
        $asks = 'Ben: Ana wants to be your partner in Lindy hop Beginners';
        $not = 'Ben: Ana no longer asks to be your partner in Lindy hop Beginners';
        $this->deleteJson('/api/student/partner-requests/'.$this->ask($this->ana, 'ben@example.com')->json('data.id'))->assertNoContent();
        CarbonImmutable::setTestNow(now()->addMinutes(11));
        app(Outbox::class)->send();
        // He has heard that she took it back, so this is news.
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->assertSame([$asks, $not, $asks], $this->mails());

        // It leaves in ten minutes, and he answers before in the app.
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
        CarbonImmutable::setTestNow(now()->addMinutes(11));
        app(Outbox::class)->send();
        $this->assertSame(OutboxMessage::EXPIRED, OutboxMessage::query()->latest('id')->value('status'));
        // He said yes, so he knows of it: he hears that it is off.
        $this->actingAs($this->ana)->deleteJson("/api/student/partner-requests/{$id}")->assertNoContent();
        $this->assertSame($not, last($this->mails()));
    }

    public function test_the_school_tells_both_that_it_turned_them_down(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
        $this->actingAs($this->manager)->deleteJson("/api/manager/partner-requests/{$id}")->assertNoContent();
        $this->assertSame([
            'Ana: The school has not approved the pair with Ben: Lindy hop Beginners',
            'Ben: The school has not approved the pair with Ana: Lindy hop Beginners',
        ], array_slice($this->mails(), 1));
    }

    public function test_turned_down_before_the_partner_answers_nobody_learns_whose_the_address_is(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->manager)->deleteJson("/api/manager/partner-requests/{$id}")->assertNoContent();
        $this->assertSame([
            'Ana: The school has not approved the pair with ben@example.com: Lindy hop Beginners',
            'Ben: The school has not approved the pair with Ana: Lindy hop Beginners',
        ], array_slice($this->mails(), 1));

        $id = $this->ask($this->ana, 'nobody@example.com')->json('data.id');
        $this->actingAs($this->manager)->deleteJson("/api/manager/partner-requests/{$id}")->assertNoContent();
        $this->assertSame('Ana: The school has not approved the pair with nobody@example.com: Lindy hop Beginners', last($this->mails()));
        $this->assertCount(4, $this->mails());

        // Eva never got the news that she was asked: nor that it is off.
        Setting::current()->update(['mail_hourly_limit' => 0]);
        $id = $this->ask($this->ana, 'eva@example.com')->json('data.id');
        $this->actingAs($this->manager)->deleteJson("/api/manager/partner-requests/{$id}")->assertNoContent();
        $this->assertCount(5, $this->mails());
        $this->assertStringStartsWith('Ana: ', last($this->mails()));
    }

    public function test_a_couple_goes_on_in_the_next_term_when_both_had_signed_up_for_it(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        $summer = $this->makeTerm('Summer', '2027-05-01', '2027-06-30');
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->ben, 'leader');
        $this->enrol($this->ana, 'follower', term: $spring);
        $this->enrol($this->ben, 'leader', term: $spring);
        $this->enrol($this->ana, 'follower', term: $summer);
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/{$id}/approve")->assertCreated();

        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners());
        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners(term: $spring));
        $this->assertSame(['Ana' => null], $this->partners(term: $summer));
        // One notice each, not one a term.
        $this->assertCount(3, $this->mails());
    }

    public function test_the_first_class_together_is_not_in_a_pause_of_theirs(): void
    {
        $this->enrol($this->ben, 'leader');
        $this->ana->pauses()->create(['starts_on' => '2027-01-11', 'ends_on' => '2027-01-24']);
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/{$id}/approve")->assertCreated();
        $lines = Notice::query()->where('user_id', $this->ana->id)->where('title', 'You have a partner')->sole()->lines;
        $this->assertStringContainsString('Tuesday 26 January', implode(' ', $lines));
    }

    public function test_a_yes_can_be_taken_back_until_the_school_confirms_it(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
        $this->actingAs($this->eva)->putJson("/api/student/partner-requests/{$id}", ['accept' => false])->assertNotFound();
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => false])->assertOk()->assertJsonPath('data.status', 'declined');
        $this->getJson('/api/student/partner-requests')->assertJsonPath('accepted', []);
        $this->actingAs($this->ana)->getJson('/api/student/partner-requests')->assertJsonPath('sent.0.status', 'declined');
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/{$id}/approve")->assertStatus(422);
    }

    public function test_two_with_the_same_role_find_out_before_the_school_has_to(): void
    {
        $theirs = $this->enrol($this->ben, 'follower');
        // The one who asks learns nothing about the address.
        $id = $this->ask($this->ana, 'ben@example.com')->assertCreated()->json('data.id');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertStatus(422)
            ->assertJsonPath('message', 'You and Ana have the same role in this class, and a couple needs two different ones. Ask the school to change one of them, then accept.');
        $theirs->update(['role' => 'leader']);
        $this->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertOk();
    }

    public function test_a_request_nobody_answered_shows_as_expired_for_a_while_after_its_term(): void
    {
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        CarbonImmutable::setTestNow('2027-02-24 10:00:00');
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertStatus(422)
            ->assertJsonPath('message', 'This class has no dates left this term.');

        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->actingAs($this->ben)->getJson('/api/student/partner-requests')->assertJsonPath('received', []);
        $this->actingAs($this->ana)->getJson('/api/student/partner-requests')->assertJsonPath('sent.0.status', 'expired');
        CarbonImmutable::setTestNow('2027-03-20 10:00:00');
        $this->getJson('/api/student/partner-requests')->assertJsonPath('sent', []);

        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->deleteJson("/api/student/partner-requests/{$id}")->assertNoContent();
        $this->getJson('/api/student/partner-requests')->assertJsonPath('sent', []);
        // Ben hears nothing about a term that is over.
        $this->assertCount(1, $this->mails());
    }

    public function test_the_email_that_links_them_says_when_where_and_in_which_role(): void
    {
        Mail::fake();
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/{$id}/approve")->assertCreated();
        Mail::assertSent(PartnerNews::class, function (PartnerNews $m) {
            if ($m->news !== 'linked' || ! $m->hasTo('ben@example.com')) {
                return false;
            }
            $m->assertSeeInText('Tuesday, 19:00–20:00 (Big)');
            $m->assertSeeInText('Tuesday 12 January, 19:00');
            $m->assertSeeInText('leader');

            return true;
        });
    }

    public function test_only_for_a_partnered_class_the_student_is_in(): void
    {
        $this->ask($this->ana, 'ana@example.com')->assertStatus(422);
        $this->ask($this->ben, 'ana@example.com')->assertStatus(422)->assertJsonPath('message', 'You can only ask for a partner in classes you are in.');
        $this->actingAs($this->ana)->postJson('/api/student/partner-requests', ['dance_class_id' => $this->solo->id, 'term_id' => $this->term->id, 'email' => 'ben@example.com'])->assertStatus(422);
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
    }

    public function test_not_once_the_class_has_no_dates_left(): void
    {
        // The last one, on Tuesday the 23rd, has been held; the term ends on the 28th.
        CarbonImmutable::setTestNow('2027-02-24 10:00:00');
        $this->ask($this->ana, 'ben@example.com')->assertStatus(422)->assertJsonPath('message', 'This class has no dates left this term.');
        CarbonImmutable::setTestNow('2027-02-23 10:00:00');
        $this->ask($this->ana, 'ben@example.com')->assertCreated();
    }

    public function test_someone_with_a_partner_cannot_accept_and_a_link_settles_requests(): void
    {
        $this->enrol($this->ben, 'leader');
        $this->enrol($this->eva, 'follower');
        $this->ask($this->eva, 'ben@example.com')->assertCreated();
        $id = $this->ask($this->ana, 'ben@example.com')->json('data.id');
        $this->link($this->eva, $this->ben);
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => true])->assertStatus(422);
        $this->actingAs($this->eva)->getJson('/api/student/partner-requests')->assertJsonPath('sent', []);
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$id}", ['accept' => false])->assertOk();
    }

    public function test_managers_see_each_role_and_the_list_takes_the_same_queries_however_long(): void
    {
        $queries = function (): int {
            DB::flushQueryLog();
            $this->actingAs($this->manager)->getJson('/api/manager/partner-requests')->assertOk();

            return count(DB::getQueryLog());
        };
        DB::enableQueryLog();
        $this->ask($this->ana, 'ben@example.com')->assertCreated();
        $one = $queries();

        foreach (range(1, 4) as $i) {
            $asks = User::factory()->create(['name' => "Asks $i"]);
            $asked = User::factory()->create(['name' => "Asked $i", 'email' => "Asked$i@example.com"]);
            $this->enrol($asks, 'leader');
            $this->enrol($asked, 'both');
            $this->ask($asks, "asked$i@example.com")->assertCreated();
        }
        $this->assertSame($one, $queries());

        $row = $this->getJson('/api/manager/partner-requests')->json('data.4');
        $this->assertSame(['Asks 4', 'leader', 'Asked 4', 'both', true],
            [$row['student']['name'], $row['role'], $row['partner']['name'], $row['partner_role'], $row['partner_in_class']]);
    }

    public function test_partners_are_only_for_partner_classes_and_people_in_them(): void
    {
        $this->enrol($this->ana, null, $this->solo);
        $this->actingAs($this->ana)->postJson('/api/student/partner-requests', [
            'dance_class_id' => $this->solo->id, 'term_id' => $this->term->id, 'email' => 'ben@example.com',
        ])->assertUnprocessable()->assertJsonPath('message', __('couples.not_partnered'));

        // Ana left Balboa after asking: there is nobody to link Ben to.
        $request = PartnerRequest::query()->create([
            'user_id' => $this->ana->id, 'dance_class_id' => $this->balboa->id, 'term_id' => $this->term->id, 'partner_email' => 'ben@example.com',
        ]);
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/$request->id/approve")
            ->assertUnprocessable()->assertJsonPath('message', __('couples.not_in_class', ['name' => 'Ana']));
    }

    public function test_a_request_already_answered_is_not_answered_again(): void
    {
        $requests = app(PartnerRequests::class);
        $request = $requests->ask($this->ana, $this->lindy, $this->term, 'ben@example.com');
        $this->someoneElseFirst('users', fn () => $requests->answer($request->fresh(), $this->ben, false));

        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$request->id}", ['accept' => true])->assertNotFound();
    }

    public function test_a_request_taken_back_as_the_partner_says_yes_tells_them(): void
    {
        $this->enrol($this->ben, 'leader');
        $requests = app(PartnerRequests::class);
        $request = $requests->ask($this->ana, $this->lindy, $this->term, 'ben@example.com');
        $this->someoneElseFirst('partner_requests', fn () => $requests->answer($request->fresh(), $this->ben, true));

        $this->actingAs($this->ana)->deleteJson("/api/student/partner-requests/{$request->id}")->assertNoContent();

        // Ben said yes: he hears that it is off, though the news that he was asked never left.
        $this->assertDatabaseMissing('partner_requests', ['id' => $request->id]);
        $this->assertSame(['Ben: Ana no longer asks to be your partner in Lindy hop Beginners'], $this->mails());
    }
}
