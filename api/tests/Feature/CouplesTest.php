<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\Term;
use App\Models\User;
use App\Support\Partners\Couples;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Tests\Support\SmallSchoolTestCase;
use Tests\Support\SomeoneElseFirst;

/** Linking two students as partners in a class, and what every later change does to the link. */
class CouplesTest extends SmallSchoolTestCase
{
    use SomeoneElseFirst;

    public function test_a_discipline_with_partners_cannot_become_individual(): void
    {
        $this->actingAs($this->manager);
        $save = fn (DanceClass $class, bool $partnered) => $this->putJson("/api/manager/disciplines/{$class->discipline_id}", ['name' => $class->discipline->name, 'partnered' => $partnered]);
        PartnerRequest::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'partner_email' => 'ben@example.com']);

        $save($this->lindy, false)->assertJsonValidationErrors(['partnered' => __('school.discipline_has_partners')]);
        $save($this->lindy, true)->assertOk();
        $save($this->balboa, false)->assertOk()->assertJsonPath('partnered', false);
        // Those of a term that is over are history.
        $this->travelTo('2027-03-01 10:00:00');
        CarbonImmutable::setTestNow('2027-03-01 10:00:00');
        $save($this->lindy, false)->assertOk();
    }

    public function test_a_couple_whose_dates_were_all_cancelled_leaves_no_trace(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $id = $this->link($this->ana, $this->ben);
        ClassSession::query()->where('date', '<', '2027-01-20')->update(['status' => SessionStatus::Cancelled]);
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');

        // They never danced together, so they don't owe the price for two.
        $this->deleteJson("/api/manager/couples/{$id}")->assertNoContent();
        $this->assertSame(0, ClassCouple::query()->count());
    }

    public function test_two_students_are_enrolled_and_linked_at_once(): void
    {
        $body = ['user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'follower'];
        $this->actingAs($this->manager)->postJson('/api/manager/enrolments', $body + ['partner' => ['user_id' => $this->ben->id]])
            ->assertCreated()->assertJsonPath('data.partner.name', 'Ben');

        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners());
        // The partner got the role that goes with hers, from today like her.
        $ben = Enrolment::query()->where('user_id', $this->ben->id)->sole();
        $this->assertSame(['leader', '2027-01-11'], [$ben->role->value, $ben->starts_on->toDateString()]);

        // In another class with someone else, and alone in a third.
        $this->postJson('/api/manager/enrolments', ['dance_class_id' => $this->balboa->id, 'partner' => ['user_id' => $this->eva->id, 'role' => 'both']] + $body)->assertCreated();
        $this->postJson('/api/manager/enrolments', ['dance_class_id' => $this->solo->id, 'role' => null] + $body)->assertCreated()->assertJsonPath('data.partner', null);
        $this->assertSame(['Ana' => 'Eva', 'Eva' => 'Ana'], $this->partners($this->balboa));
        $this->getJson("/api/manager/terms/{$this->term->id}/enrolments")
            ->assertJsonPath('classes.0.couples', 1)->assertJsonPath('classes.1.couples', 0);
        $mine = collect($this->getJson("/api/manager/students/{$this->ana->id}")->assertOk()->json('data.enrolments'));
        $this->assertSame(['Ben', 'Eva', null], $mine->sortBy('dance_class_id')->pluck('partner.name', 'dance_class_id')->only([
            $this->lindy->id, $this->balboa->id, $this->solo->id,
        ])->sortBy(fn ($name) => $name ?? 'Z')->values()->all());
    }

    public function test_both_are_enrolled_or_neither_is(): void
    {
        $body = ['user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'follower'];
        $this->ben->update(['active' => false]);
        $message = $this->actingAs($this->manager)->postJson('/api/manager/enrolments', $body + ['partner' => ['user_id' => $this->ben->id]])
            ->assertStatus(422)->json('errors.partner.0');
        $this->assertStringStartsWith('Ben: ', $message);
        // Two followers do not go together.
        $this->postJson('/api/manager/enrolments', $body + ['partner' => ['user_id' => $this->eva->id, 'role' => 'follower']])->assertStatus(422);
        $this->postJson('/api/manager/enrolments', $body + ['partner' => ['user_id' => $this->ana->id]])->assertStatus(422);
        $this->postJson('/api/manager/enrolments', ['dance_class_id' => $this->solo->id, 'partner' => ['user_id' => $this->eva->id]] + $body)->assertStatus(422);
        $this->assertSame(0, Enrolment::query()->count());
    }

    public function test_someone_already_in_the_class_is_only_linked(): void
    {
        $ben = $this->enrol($this->ben, 'leader');
        $this->actingAs($this->manager)->postJson('/api/manager/enrolments', [
            'user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id,
            'role' => 'follower', 'partner' => ['user_id' => $this->ben->id],
        ])->assertCreated();
        $this->assertNull($ben->fresh()->starts_on);
        // The class already held stays as it was.
        $this->assertSame('2027-01-11', ClassCouple::query()->sole()->starts_on->toDateString());
    }

    public function test_which_students_can_be_linked(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->askToLink($this->ana, $this->ben)->assertStatus(422)->assertJsonPath('message', 'Ben is not in this class from its next date on.');
        $this->enrol($this->ben, 'leader');
        $eva = $this->enrol($this->eva, 'follower');
        $this->askToLink($this->ana, $this->eva)->assertStatus(422);
        $this->askToLink($this->ana, $this->ana)->assertStatus(422);
        $this->link($this->ben, $this->ana);

        // One partner at a time in a class.
        $this->askToLink($this->eva, $this->ben)->assertStatus(422)->assertJsonPath('message', 'Ben already has a partner in this class.');
        $eva->update(['role' => 'both']);
        $this->askToLink($this->eva, $this->ana)->assertStatus(422);

        $this->enrol($this->ana, null, $this->solo);
        $this->enrol($this->ben, null, $this->solo);
        $this->askToLink($this->ana, $this->ben, $this->solo)->assertStatus(422);
    }

    public function test_unlinking_keeps_both_in_the_class_and_the_classes_held(): void
    {
        [$ana, $ben] = [$this->enrol($this->ana, 'follower'), $this->enrol($this->ben, 'leader')];
        $id = $this->link($this->ana, $this->ben);
        // Before any class together: as if they had never been linked.
        $this->deleteJson("/api/manager/couples/{$id}")->assertNoContent();
        $this->assertSame(0, ClassCouple::query()->count());

        $id = $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->deleteJson("/api/manager/couples/{$id}")->assertNoContent();
        $this->assertSame('2027-01-19', ClassCouple::query()->sole()->ends_on->toDateString());
        $this->assertSame(['Ana' => null, 'Ben' => null], $this->partners());
        $this->assertNull($ana->fresh()->ends_on);
        $this->assertNull($ben->fresh()->ends_on);
        // The class of the 19th still shows them together, the next one does not.
        $partnerOn = fn (string $date) => collect($this->getJson('/api/manager/sessions/'.$this->sessionOn($date)->id)->json('data.students'))->firstWhere('name', 'Ana')['partner'] ?? null;
        $this->assertSame('Ben', $partnerOn('2027-01-19')['name']);
        $this->assertNull($partnerOn('2027-01-26'));

        // Each can have another partner from then on.
        $this->enrol($this->eva, 'follower');
        $this->link($this->eva, $this->ben);
        $this->assertSame(['Ana' => null, 'Ben' => 'Eva', 'Eva' => 'Ben'], $this->partners());
    }

    public function test_when_one_leaves_the_other_stays_alone_or_leaves_too(): void
    {
        [$ana, $ben] = [$this->enrol($this->ana, 'follower'), $this->enrol($this->ben, 'leader')];
        $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->deleteJson("/api/manager/enrolments/{$ana->id}")->assertOk();
        $this->assertSame('2027-01-19', ClassCouple::query()->sole()->ends_on->toDateString());
        $this->assertNull($ben->fresh()->ends_on);

        $eva = $this->enrol($this->eva, 'follower');
        $this->link($this->eva, $this->ben);
        CarbonImmutable::setTestNow('2027-02-03 10:00:00');
        $this->deleteJson("/api/manager/enrolments/{$eva->id}?with_partner=1")->assertOk();
        $this->assertSame('2027-02-02', $eva->fresh()->ends_on->toDateString());
        $this->assertSame('2027-02-02', $ben->fresh()->ends_on->toDateString());
    }

    public function test_deactivating_a_student_leaves_the_partner_alone(): void
    {
        $this->enrol($this->ana, 'follower');
        $ben = $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        $this->putJson("/api/manager/students/{$this->ana->id}", ['name' => 'Ana', 'email' => 'ana@example.com', 'active' => false])->assertOk();
        $this->assertSame(0, ClassCouple::query()->count());
        $this->assertNull($ben->fresh()->ends_on);
        $this->assertNull($this->partners()['Ben']);
    }

    public function test_new_dates_shorten_the_link(): void
    {
        $ana = $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        $this->putJson("/api/manager/enrolments/{$ana->id}", ['starts_on' => '2027-01-18', 'ends_on' => '2027-02-10'])
            ->assertOk()->assertJsonPath('data.partner.name', 'Ben');
        $couple = ClassCouple::query()->sole();
        $this->assertSame(['2027-01-18', '2027-02-10'], [$couple->starts_on->toDateString(), $couple->ends_on->toDateString()]);
        $this->putJson("/api/manager/enrolments/{$ana->id}", ['starts_on' => '2027-02-15', 'ends_on' => null])->assertOk()->assertJsonPath('data.partner', null);
        $this->assertSame(0, ClassCouple::query()->count());
    }

    public function test_roles_that_do_not_go_together_are_refused_and_can_be_swapped(): void
    {
        $ana = $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $id = $this->link($this->ana, $this->ben);
        $this->putJson("/api/manager/enrolments/{$ana->id}", ['role' => 'leader'])->assertStatus(422)
            ->assertJsonPath('errors.role.0', 'That is also the role of their partner, Ben. Swap their roles, or unlink them first.');

        $this->postJson("/api/manager/couples/{$id}/swap-roles")->assertNoContent();
        // Both keep the role they had in the class already held.
        $roles = fn (User $u) => Enrolment::query()->where('user_id', $u->id)->orderBy('id')->get()->map(fn (Enrolment $e) => $e->role->value.' '.$e->starts_on?->toDateString())->all();
        $this->assertSame(['follower ', 'leader 2027-01-11'], $roles($this->ana));
        $this->assertSame(['leader ', 'follower 2027-01-11'], $roles($this->ben));
        $current = collect($this->getJson("/api/manager/classes/{$this->lindy->id}/enrolments?term_id={$this->term->id}")->json('data'))->whereNull('ends_on');
        $this->assertSame(['Ana', 'Ben'], $current->pluck('partner.name')->sort()->values()->all());

        // "Both" goes with anyone.
        $now = Enrolment::query()->where('user_id', $this->ana->id)->whereNull('ends_on')->sole();
        $this->putJson("/api/manager/enrolments/{$now->id}", ['role' => 'both'])->assertOk()->assertJsonPath('data.partner.name', 'Ben');
    }

    public function test_a_couple_does_not_follow_one_who_stays_longer_into_days_with_the_same_role(): void
    {
        $this->enrol($this->ana, 'follower');
        $ben = $this->enrol($this->ben, 'leader');
        $couple = $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-13 10:00:00');
        $this->postJson("/api/manager/couples/{$couple}/swap-roles")->assertNoContent();
        // Ben leaves, and later stays after all, in the role he had first: Ana's now.
        $new = Enrolment::query()->where('user_id', $this->ben->id)->where('role', 'follower')->sole();
        $this->deleteJson("/api/manager/enrolments/{$new->id}")->assertNoContent();
        $this->putJson("/api/manager/enrolments/{$ben->id}", ['ends_on' => null])->assertOk()->assertJsonPath('data.partner', null);

        $this->assertSame('2027-01-12', ClassCouple::query()->sole()->ends_on->toDateString());
    }

    public function test_copying_to_a_new_term_keeps_couples_where_both_go_on(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->link($this->ana, $this->ben);
        $this->enrol($this->eva, 'follower', $this->balboa);
        $fede = User::factory()->create(['name' => 'Fede']);
        $gone = $this->enrol($fede, 'leader', $this->balboa);
        $this->link($this->eva, $fede, $this->balboa);

        CarbonImmutable::setTestNow('2027-02-20 10:00:00');
        $next = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();
        $this->deleteJson("/api/manager/enrolments/{$gone->id}")->assertOk();
        $this->postJson("/api/manager/terms/{$next->id}/renew", ['from_term_id' => $this->term->id])->assertOk()->assertJsonPath('created', 3);
        $this->assertSame(['Ana' => 'Ben', 'Ben' => 'Ana'], $this->partners(null, $next));
        $this->assertSame(['Eva' => null], $this->partners($this->balboa, $next));

        // Copying again changes nothing.
        $this->postJson("/api/manager/terms/{$next->id}/renew", ['from_term_id' => $this->term->id])->assertOk()->assertJsonPath('created', 0);
        $this->assertSame(1, ClassCouple::query()->where('term_id', $next->id)->count());
    }

    public function test_a_discipline_that_begins_to_have_roles_first_asks_for_them(): void
    {
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $this->link($this->ana, $this->ben);
        $next = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);
        app(SessionScheduler::class)->syncAll();
        // Ben was enrolled in the next term while Lindy hop had no roles.
        $this->enrol($this->ben, null, null, $next);

        // The couple isn't carried over, and nothing else goes wrong.
        $this->actingAs($this->manager)->postJson("/api/manager/terms/{$next->id}/renew", ['from_term_id' => $this->term->id])
            ->assertOk()->assertJsonPath('created', 1);
        $this->assertSame(0, ClassCouple::query()->where('term_id', $next->id)->count());
        foreach ([[$this->ana, $this->ben], [$this->ben, $this->ana]] as [$one, $other]) {
            $this->postJson('/api/manager/couples', [
                'dance_class_id' => $this->lindy->id, 'term_id' => $next->id, 'user_id' => $one->id, 'partner_id' => $other->id,
            ])->assertUnprocessable()->assertJsonPath('message', 'Ben has no role in this class. Choose one first.');
        }
    }

    public function test_the_roster_takes_the_same_queries_however_many_couples(): void
    {
        $queries = function (): int {
            DB::flushQueryLog();
            $this->partners();

            return count(DB::getQueryLog());
        };
        DB::enableQueryLog();
        $couple = function (): void {
            [$one, $other] = User::factory()->count(2)->create()->all();
            $this->enrol($one, 'leader');
            $this->enrol($other, 'follower');
            $this->link($one, $other);
        };
        $couple();
        $one = $queries();
        array_map(fn () => $couple(), range(1, 4));
        $this->assertSame($one, $queries());
    }

    public function test_a_couple_separated_by_the_school_stays_apart_when_one_comes_back(): void
    {
        $mine = $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $couple = $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $this->deleteJson("/api/manager/couples/{$couple}")->assertNoContent();
        $this->deleteJson("/api/manager/enrolments/{$mine->id}")->assertOk();
        $this->putJson("/api/manager/enrolments/{$mine->id}", ['ends_on' => null])->assertOk();

        $this->assertSame('2027-01-19', ClassCouple::query()->sole()->ends_on?->toDateString());
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->assertSame(['Ana' => null, 'Ben' => null], $this->partners());
    }

    public function test_a_couple_no_longer_linked_does_not_swap_roles(): void
    {
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $couple = $this->link($this->ana, $this->ben);
        CarbonImmutable::setTestNow('2027-01-19 20:30:00');
        $this->postJson("/api/manager/couples/{$couple}/swap-roles")->assertNoContent();
        $this->deleteJson("/api/manager/couples/{$couple}")->assertNoContent();

        $this->postJson("/api/manager/couples/{$couple}/swap-roles")->assertJsonValidationErrors('partner');
        $this->assertSame(4, Enrolment::query()->count());
    }

    public function test_a_student_is_not_linked_to_two_partners(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->enrol($this->eva, 'leader');
        $this->someoneElseFirst('users', fn () => app(Couples::class)->link($this->lindy, $this->term, $this->ana, $this->eva));

        $this->askToLink($this->ana, $this->ben)->assertUnprocessable()->assertJsonPath('message', 'Ana already has a partner in this class.');
    }
}
