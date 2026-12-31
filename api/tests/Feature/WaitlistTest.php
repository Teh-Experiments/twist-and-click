<?php

namespace Tests\Feature;

use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\RenewalAnswer;
use App\Models\Room;
use App\Models\Term;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** Waiting for a place. The lindy class has room for two, and Ben and Cleo are in it until the end of Winter. */
class WaitlistTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    private User $cleo;

    private Enrolment $bens;

    protected function setUp(): void
    {
        parent::setUp();
        $small = Room::query()->create(['name' => 'Small', 'capacity' => 2]);
        $this->lindy->update(['room_id' => $small->id]);
        $this->cleo = User::factory()->create(['name' => 'Cleo']);
        $this->bens = $this->enrol($this->ben, 'leader');
        $this->enrol($this->cleo, 'follower');
    }

    private function spring(): Term
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();

        return $spring;
    }

    private function join(User $student, ?string $role = 'leader', ?int $class = null)
    {
        return $this->actingAs($student)->postJson('/api/student/waitlist', ['dance_class_id' => $class ?? $this->lindy->id, 'role' => $role]);
    }

    private function putOnList(User $student, ?string $role = 'leader')
    {
        return $this->actingAs($this->manager)->postJson("/api/manager/classes/{$this->lindy->id}/waitlist", ['user_id' => $student->id, 'role' => $role]);
    }

    private function givePlace(User $student, ?Term $term = null, array $more = [])
    {
        $entry = WaitlistEntry::query()->where('user_id', $student->id)->sole();

        return $this->actingAs($this->manager)->postJson("/api/manager/waitlist/{$entry->id}/enrol", $more + ['term_id' => ($term ?? $this->term)->id]);
    }

    /** @return list<string> "class: free places in the term, waiting" */
    private function onToday(): array
    {
        return collect($this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertOk()->json('attention.waitlist'))
            ->map(fn (array $r) => "{$r['class']}: {$r['free']} in {$r['term']['name']}, {$r['waiting']}")->all();
    }

    /** @return list<int> */
    private function offeredTo(User $student): array
    {
        return $this->actingAs($student)->getJson('/api/student/waitlist')->assertOk()->json('full.*.class.id');
    }

    public function test_a_student_waits_for_a_full_class_and_leaves_the_list(): void
    {
        $this->enrol($this->ana, 'follower', $this->balboa);
        // Neither the classes with places nor, to whoever is in it, their own.
        $this->assertSame([$this->lindy->id], $this->offeredTo($this->ana));
        $this->assertSame([], $this->offeredTo($this->ben));

        $id = $this->join($this->ana, 'follower')->assertCreated()->assertJsonPath('data.role', 'follower')->json('data.id');
        // A second tap changes nothing but the role.
        $this->join($this->ana, 'both')->assertCreated()->assertJsonPath('data.id', $id);
        $this->actingAs($this->ana)->getJson('/api/student/waitlist')->assertOk()
            ->assertJsonPath('data.0.class.id', $this->lindy->id)->assertJsonPath('data.0.role', 'both')
            ->assertJsonPath('data.0.since', '2027-01-11T10:00:00Z')->assertJsonPath('full', []);

        $this->actingAs($this->eva)->deleteJson("/api/student/waitlist/{$id}")->assertNotFound();
        $this->actingAs($this->ana)->deleteJson("/api/student/waitlist/{$id}")->assertNoContent();
        $this->assertSame(0, WaitlistEntry::query()->count());
    }

    public function test_the_role_offered_is_the_one_they_last_had_in_that_discipline(): void
    {
        $twin = $this->makeClass(weekday: 5);
        $this->enrol($this->ana, 'follower', $twin);
        $this->actingAs($this->ana)->getJson('/api/student/waitlist')->assertJsonPath('full.0.role', 'follower');
        $this->actingAs($this->eva)->getJson('/api/student/waitlist')->assertJsonPath('full.0.role', null);
    }

    public function test_a_class_can_be_full_for_one_role_while_the_other_has_places(): void
    {
        // Two followers and one leader in a room for four: one more leader fits.
        Room::query()->where('name', 'Small')->update(['capacity' => 4]);
        $second = $this->enrol(User::factory()->create(), 'follower');
        $full = fn (User $student) => $this->actingAs($student)->getJson('/api/student/waitlist')->assertOk();
        $full($this->ana)->assertJsonPath('full.0.class.id', $this->lindy->id)->assertJsonPath('full.0.roles', ['follower']);

        $refused = 'There is still a place for you in this class. Ask the school to enrol you.';
        $this->join($this->ana, 'leader')->assertStatus(422)->assertJsonPath('message', $refused);
        $this->join($this->ana, 'both')->assertStatus(422)->assertJsonPath('message', $refused);
        $this->join($this->ana, 'follower')->assertCreated();
        // Nor by changing the role once on the list.
        $this->join($this->ana, 'leader')->assertStatus(422);
        $this->assertSame('follower', WaitlistEntry::query()->sole()->role->value);

        // The place left is not one for her.
        $this->assertSame([], $this->onToday());
        $this->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->assertJsonPath('terms.0.free', 1)->assertJsonPath('terms.0.full_for', ['follower']);

        // Once a follower leaves, one of the two places is.
        $second->delete();
        $this->assertSame(['Lindy hop Beginners: 1 in Winter, 1'], $this->onToday());
        $this->assertSame([], $this->offeredTo($this->eva));
    }

    public function test_an_odd_number_of_places_gives_either_role_the_extra_one(): void
    {
        Room::query()->where('name', 'Small')->update(['capacity' => 3]);
        // One of each: the third may be either.
        $this->assertSame([], $this->offeredTo($this->ana));
        // Whoever dances both takes the last one.
        $this->enrol(User::factory()->create(), 'both');
        $this->actingAs($this->ana)->getJson('/api/student/waitlist')->assertJsonPath('full.0.roles', ['leader', 'follower', 'both']);
    }

    public function test_a_class_without_roles_is_full_when_the_room_is(): void
    {
        $this->lindy->discipline->update(['partnered' => false]);
        Enrolment::query()->update(['role' => null]);
        $this->actingAs($this->ana)->getJson('/api/student/waitlist')->assertJsonPath('full.0.roles', [])->assertJsonPath('full.0.role', null);
        $this->join($this->ana, null)->assertCreated();
        $this->actingAs($this->manager)->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->assertJsonPath('terms.0.full_for', []);
        $this->bens->delete();
        $this->assertSame(['Lindy hop Beginners: 1 in Winter, 1'], $this->onToday());
    }

    public function test_a_school_can_keep_the_lists_to_itself(): void
    {
        $this->join($this->ana)->assertCreated();
        $this->actingAs($this->manager)->putJson('/api/manager/settings', ['waitlist_join_enabled' => false])
            ->assertOk()->assertJsonPath('waitlist_join_enabled', false);

        $this->join($this->eva)->assertForbidden()->assertJsonPath('message', 'At this school, the school itself puts students on the waiting lists.')->assertJsonPath('switched_off', true);
        $this->actingAs($this->eva)->getJson('/api/student/waitlist')->assertJsonPath('can_join', false)->assertJsonPath('full', []);
        $this->putOnList($this->eva)->assertCreated();

        // Whoever was on a list still is, and can leave it.
        $id = $this->actingAs($this->ana)->getJson('/api/student/waitlist')->assertJsonPath('data.0.class.id', $this->lindy->id)->json('data.0.id');
        $this->deleteJson("/api/student/waitlist/{$id}")->assertNoContent();
        $this->assertSame([$this->eva->id], WaitlistEntry::query()->pluck('user_id')->all());
    }

    public function test_who_cannot_wait_is_told_why(): void
    {
        $this->join($this->ana, null)->assertStatus(422)->assertJsonValidationErrors('role');
        $this->join($this->ana, class: $this->balboa->id)->assertStatus(422)->assertJsonPath('message', 'There is still a place for you in this class. Ask the school to enrol you.');
        $this->join($this->ben)->assertStatus(422)->assertJsonPath('message', 'You already have a place in this class.');
        $this->putOnList($this->ben)->assertStatus(422)->assertJsonPath('message', 'Ben already has a place in this class.');
        $this->putOnList($this->manager)->assertStatus(422)->assertJsonValidationErrors('user_id');
        $this->lindy->update(['active' => false]);
        $this->join($this->ana)->assertStatus(422)->assertJsonPath('message', 'This class is no longer running.');
    }

    public function test_managers_see_the_list_in_order_and_how_many_wait(): void
    {
        $this->join($this->eva, 'follower')->assertCreated();
        CarbonImmutable::setTestNow('2027-01-11 11:00:00');
        $this->putOnList($this->ana, 'leader')->assertCreated()->assertJsonPath('data.by_school', true);

        $list = $this->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->assertOk()
            ->assertJsonPath('terms', [['id' => $this->term->id, 'name' => 'Winter', 'capacity' => 2, 'taken' => 2, 'expected' => 0, 'free' => 0, 'full_for' => ['leader', 'follower', 'both']]]);
        $this->assertSame([['Eva', 'follower', false], ['Ana', 'leader', true]],
            array_map(fn (array $e) => [$e['student']['name'], $e['role'], $e['by_school']], $list->json('data')));

        $waiting = fn (Term $term) => collect($this->getJson("/api/manager/terms/{$term->id}/enrolments")->assertOk()->json('classes'))->pluck('waiting', 'id')->all();
        $this->assertSame(2, $waiting($this->term)[$this->lindy->id]);
        $this->assertSame(0, $waiting($this->term)[$this->balboa->id]);
        $old = $this->makeTerm('Autumn', '2026-10-01', '2026-12-31');
        $this->assertSame(0, $waiting($old)[$this->lindy->id]);

        $this->deleteJson('/api/manager/waitlist/'.$list->json('data.0.id'))->assertNoContent();
        $this->assertSame(1, $waiting($this->term)[$this->lindy->id]);
    }

    public function test_today_says_so_when_someone_drops_out_and_the_place_goes_to_who_the_manager_picks(): void
    {
        $this->join($this->ana, 'leader');
        $this->join($this->eva, 'follower');
        $this->assertSame([], $this->onToday());

        $this->deleteJson("/api/manager/enrolments/{$this->bens->id}")->assertOk();
        // His last class was on the 5th, and the place is free from today on.
        // It is a leader's: Eva would be the second follower in a room for one couple.
        $this->assertSame(['Lindy hop Beginners: 1 in Winter, 1'], $this->onToday());

        $this->givePlace($this->eva, more: ['notify' => true])->assertCreated()
            ->assertJsonPath('data.role', 'follower')->assertJsonPath('data.starts_on', '2027-01-11')
            ->assertJsonPath('emails', ['sent' => 0, 'mail_configured' => false]);
        $this->assertSame('You have a place in Lindy hop Beginners', OutboxMessage::query()->where('kind', 'waitlist_place')->where('user_id', $this->eva->id)->sole()->subject);
        $this->assertSame([$this->ana->id], WaitlistEntry::query()->pluck('user_id')->all());
        $this->assertSame([], $this->onToday());

        // A full class does not stop the school, which may also change the role and say nothing.
        $this->givePlace($this->ana, more: ['role' => 'both'])->assertCreated()->assertJsonPath('data.role', 'both')->assertJsonPath('emails', null);
        $this->assertSame(1, OutboxMessage::query()->where('kind', 'waitlist_place')->count());
    }

    public function test_enrolling_them_any_other_way_takes_them_off_the_list_too(): void
    {
        $this->join($this->ana);
        $this->actingAs($this->manager);
        // Not a correction of a term that is over.
        $old = $this->makeTerm('Autumn', '2026-10-01', '2026-12-31');
        $enrol = fn (Term $term) => $this->postJson('/api/manager/enrolments', ['user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $term->id, 'role' => 'leader']);
        $enrol($old)->assertCreated();
        $this->assertSame(1, WaitlistEntry::query()->count());
        $this->givePlace($this->ana, $old)->assertStatus(422)->assertJsonPath('message', 'Autumn is over.');
        $enrol($this->term)->assertCreated();
        $this->assertSame(0, WaitlistEntry::query()->count());
    }

    public function test_a_place_in_the_next_term_is_free_once_someone_does_not_go_on(): void
    {
        $this->join($this->ana);
        $spring = $this->spring();
        // Nobody is enrolled in Spring yet, but Ben and Cleo are expected to go on.
        $this->assertSame([], $this->onToday());
        $terms = $this->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->json('terms');
        $this->assertSame([['Winter', 2, 0], ['Spring', 2, 0]], array_map(fn (array $t) => [$t['name'], $t['taken'], $t['free']], $terms));

        RenewalAnswer::query()->create(['term_id' => $this->term->id, 'user_id' => $this->ben->id, 'going_on' => false]);
        $this->assertSame(['Lindy hop Beginners: 1 in Spring, 1'], $this->onToday());

        // In another class only: she left this one on purpose.
        $this->enrol($this->cleo, 'follower', $this->balboa, $spring);
        $this->assertSame(['Lindy hop Beginners: 1 in Spring, 1'], $this->onToday());

        $this->givePlace($this->ana, $spring)->assertCreated()->assertJsonPath('data.term.name', 'Spring')->assertJsonPath('data.starts_on', null);
        $this->assertSame([], $this->onToday());
        $this->assertSame([], $this->offeredTo($this->ana));
    }

    public function test_in_the_first_week_of_a_term_those_still_to_answer_keep_their_place(): void
    {
        $this->join($this->ana);
        $this->spring();
        CarbonImmutable::setTestNow('2027-03-03 10:00:00');
        $this->assertSame([], $this->onToday());
        CarbonImmutable::setTestNow('2027-03-08 10:00:00');
        $this->assertSame(['Lindy hop Beginners: 1 in Spring, 1'], $this->onToday());
    }

    public function test_someone_leaving_at_the_end_of_term_can_wait_for_the_next(): void
    {
        $spring = $this->spring();
        foreach ([$this->ana, $this->eva] as $i => $student) {
            $this->enrol($student, $i ? 'leader' : 'follower', null, $spring);
        }
        RenewalAnswer::query()->create(['term_id' => $this->term->id, 'user_id' => $this->ben->id, 'going_on' => false]);
        $this->assertSame([$this->lindy->id], $this->offeredTo($this->ben));
        $this->join($this->ben)->assertCreated();
        // Out of Winter, whose places are of no use to him while he is in it.
        Enrolment::query()->where('user_id', $this->cleo->id)->delete();
        $this->assertSame([], $this->onToday());
    }

    public function test_a_school_before_its_first_term_counts_who_signed_up_for_it(): void
    {
        CarbonImmutable::setTestNow('2026-12-01 10:00:00');
        $this->assertSame([$this->lindy->id], $this->offeredTo($this->ana));
        Term::query()->delete();
        $this->assertSame([], $this->offeredTo($this->ana));
    }

    public function test_a_class_with_no_dates_left_has_no_places_to_give(): void
    {
        $this->join($this->ana);
        $this->bens->delete();
        CarbonImmutable::setTestNow('2027-02-24 10:00:00');
        $this->assertSame([], $this->onToday());
    }

    public function test_who_was_put_on_the_list_for_their_role_waits_until_it_suits(): void
    {
        Room::query()->where('name', 'Small')->update(['capacity' => 10]);
        $this->enrol($this->eva, 'follower');
        // One leader and two followers, with places left: another follower waits for a leader.
        $this->putOnList($this->ana, 'follower')->assertCreated();
        $this->assertSame([], $this->onToday());
        $this->enrol(User::factory()->create(), 'both');
        $this->assertSame(['Lindy hop Beginners: 3 in Winter, 1'], $this->onToday());

        $this->putOnList($this->ana, 'both')->assertCreated();
        $this->assertSame(['Lindy hop Beginners: 6 in Winter, 1'], $this->onToday());
        // A room without a capacity has no number of free places to offer.
        Room::query()->where('name', 'Small')->update(['capacity' => null]);
        $this->assertSame([], $this->onToday());
    }

    public function test_nobody_waits_after_leaving_the_school_or_for_a_class_that_ends(): void
    {
        $this->join($this->ana);
        $this->join($this->eva);
        $this->actingAs($this->manager);
        $this->putJson("/api/manager/students/{$this->ana->id}", ['name' => 'Ana', 'email' => 'ana@example.com', 'active' => false])->assertOk();
        $this->assertSame([$this->eva->id], WaitlistEntry::query()->pluck('user_id')->all());
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false, 'confirm' => true])->assertOk();
        $this->assertSame(0, WaitlistEntry::query()->count());
    }

    public function test_whoever_left_the_list_meanwhile_is_not_enrolled(): void
    {
        $this->join($this->ana);
        $this->someoneElseFirst('users', fn () => WaitlistEntry::query()->delete());
        $this->givePlace($this->ana)->assertStatus(422)->assertJsonPath('message', 'Ana is no longer on this waiting list. Reload the page.');
        $this->assertFalse(Enrolment::query()->where('user_id', $this->ana->id)->exists());
    }

    public function test_whoever_was_enrolled_meanwhile_does_not_join_the_list(): void
    {
        $this->someoneElseFirst('users', fn () => $this->enrol($this->ana, 'leader'));
        $this->join($this->ana)->assertStatus(422)->assertJsonPath('message', 'You already have a place in this class.');
    }

    public function test_someone_given_a_place_for_the_next_term_keeps_the_ones_they_have(): void
    {
        $this->enrol($this->ana, 'follower', $this->balboa);
        $this->balboa->update(['room_id' => $this->lindy->room_id]);
        $this->enrol($this->eva, 'leader', $this->balboa);
        $spring = $this->spring();
        $this->putOnList($this->ana, 'follower')->assertCreated();
        $this->givePlace($this->ana, $spring)->assertCreated();

        // She is still expected to go on in Balboa too.
        $this->getJson("/api/manager/classes/{$this->balboa->id}/waitlist")->assertJsonPath('terms.1.taken', 2)->assertJsonPath('terms.1.expected', 2);
    }

    public function test_the_school_sees_how_many_places_are_only_expected(): void
    {
        $spring = $this->spring();
        $this->enrol($this->ben, 'leader', null, $spring);
        $this->putOnList($this->eva, 'follower')->assertCreated()->assertJsonPath('data.in_terms', []);
        // In Winter already, she waits for a place in Spring.
        $this->bens->delete();
        $this->putOnList($this->ana, 'leader')->assertCreated();
        $this->enrol($this->ana, 'leader');

        $list = $this->getJson("/api/manager/classes/{$this->lindy->id}/waitlist")->assertOk();
        $this->assertSame([['Winter', 2, 0], ['Spring', 3, 2]], array_map(fn (array $t) => [$t['name'], $t['taken'], $t['expected']], $list->json('terms')));
        $this->assertSame([[], [$this->term->id]], $list->json('data.*.in_terms'));

        $row = fn (Term $term) => collect($this->getJson("/api/manager/terms/{$term->id}/enrolments")->assertOk()->json('classes'))->firstWhere('id', $this->lindy->id);
        $this->assertSame([2, 0], [$row($this->term)['counts']['total'], $row($this->term)['expected']]);
        $this->assertSame([1, 2], [$row($spring)['counts']['total'], $row($spring)['expected']]);
    }

    public function test_someone_who_stays_after_all_no_longer_waits(): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/enrolments/{$this->bens->id}", ['ends_on' => '2027-01-20'])->assertOk();
        CarbonImmutable::setTestNow('2027-01-25 10:00:00');
        $this->putOnList($this->ben)->assertCreated();
        // Neither an earlier last day nor a few days more is a place.
        $this->putJson("/api/manager/enrolments/{$this->bens->id}", ['ends_on' => '2027-01-13'])->assertOk();
        $this->putJson("/api/manager/enrolments/{$this->bens->id}", ['ends_on' => '2027-02-03'])->assertOk();
        $this->assertSame(1, WaitlistEntry::query()->count());
        // Nor to the end of this term, for someone who waits for the next.
        $this->spring();
        $answer = RenewalAnswer::query()->create(['term_id' => $this->term->id, 'user_id' => $this->ben->id, 'going_on' => false]);
        $this->putJson("/api/manager/enrolments/{$this->bens->id}", ['ends_on' => null])->assertOk();
        $this->assertSame(1, WaitlistEntry::query()->count());
        $answer->delete();
        $this->putJson("/api/manager/enrolments/{$this->bens->id}", ['ends_on' => '2027-02-03'])->assertOk();
        $this->putJson("/api/manager/enrolments/{$this->bens->id}", ['ends_on' => null])->assertOk();
        $this->assertSame(0, WaitlistEntry::query()->count());
    }

    public function test_a_place_is_given_in_the_role_they_changed_to_just_then(): void
    {
        $this->join($this->ana);
        $this->someoneElseFirst('waitlist_entries', fn () => WaitlistEntry::query()->update(['role' => 'follower']));
        $this->givePlace($this->ana)->assertCreated()->assertJsonPath('data.role', 'follower');
    }

    public function test_the_school_is_asked_before_a_list_goes_with_its_class(): void
    {
        $this->actingAs($this->manager);
        Enrolment::query()->delete();
        $this->putOnList($this->ana)->assertCreated();
        $goes = '1 person is waiting for a place in it: the waiting list is deleted.';
        $asked = $this->putJson("/api/manager/classes/{$this->lindy->id}", ['active' => false])->assertConflict()->json('message');
        $this->assertStringContainsString($goes, $asked);
        $this->putOnList($this->eva)->assertCreated();
        $this->lindy->sessions()->delete();
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}")->assertConflict()
            ->assertJsonPath('message', '2 people are waiting for a place in it: the waiting list is deleted.');
        $this->assertSame(2, WaitlistEntry::query()->count());
        $this->deleteJson("/api/manager/classes/{$this->lindy->id}?confirm=1")->assertNoContent();
        $this->assertSame(0, WaitlistEntry::query()->count());
    }
}
