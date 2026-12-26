<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\SpotAlert;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Open spots. Today is Monday 2027-01-04. The target class is Lindy hop
 * Intermediate on Tuesdays at 19:00 Madrid (18:00 UTC), with 10 followers and
 * 7 leaders; with 4 notice hours its deadline is 14:00 UTC.
 */
class OpenSpotsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private User $manager;

    private Term $winter;

    private Discipline $lindy;

    private DanceClass $target;

    private DanceClass $advanced;

    private DanceClass $beginners;

    private DanceClass $advancedSameTime;

    private ClassSession $tuesday;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool(['absence_notice_hours' => 4]);
        $this->manager = User::factory()->manager()->create();

        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-01-31');

        $this->target = $this->makeClass(level: 'Intermediate', position: 2);
        $this->advanced = $this->makeClass(level: 'Advanced', weekday: 3, at: '20:00', position: 3);
        $this->beginners = $this->makeClass(weekday: 4);
        $this->advancedSameTime = $this->makeClass(level: 'Advanced', position: 3, room: 'Small');
        $this->lindy = $this->target->discipline;
        app(SessionScheduler::class)->syncAll();
        $this->tuesday = ClassSession::query()->where('dance_class_id', $this->target->id)->where('date', '2027-01-05')->firstOrFail();

        $this->students($this->target, 'follower', 10);
        $this->students($this->target, 'leader', 7);
    }

    protected function tearDown(): void
    {
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    /** @return list<User> */
    private function students(DanceClass $class, string $role, int $n = 1): array
    {
        return array_map(function () use ($class, $role) {
            $user = User::factory()->create();
            Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $class->id, 'term_id' => $this->winter->id, 'role' => $role]);

            return $user;
        }, range(1, $n));
    }

    private function take(User $student)
    {
        return $this->actingAs($student)->postJson("/api/student/sessions/{$this->tuesday->id}/spot");
    }

    private function detail()
    {
        return $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->tuesday->id}")->assertOk()->json('data');
    }

    public function test_ten_followers_and_seven_leaders_open_exactly_three_leader_spots_after_the_deadline(): void
    {
        CarbonImmutable::setTestNow('2027-01-05 13:59:00');
        $before = $this->detail();
        $this->assertSame(['role' => 'leader', 'count' => 3], $before['counts']['missing']);
        $this->assertNull($before['open_spots'], 'Nothing opens before the deadline.');

        CarbonImmutable::setTestNow('2027-01-05 14:00:00');
        $this->assertSame(['role' => 'leader', 'count' => 3], $this->detail()['open_spots']);
        $this->getJson('/api/manager/dashboard')->assertJsonPath('data.0.open_spots', ['role' => 'leader', 'count' => 3]);

        CarbonImmutable::setTestNow('2027-01-05 18:00:00');
        $this->assertNull($this->detail()['open_spots'], 'Nothing opens once the class has started.');
    }

    public function test_who_can_take_a_spot(): void
    {
        [$advancedLeader] = $this->students($this->advanced, 'leader');
        [$advancedFollower] = $this->students($this->advanced, 'follower');
        [$advancedBoth] = $this->students($this->advanced, 'both');
        [$beginnerLeader] = $this->students($this->beginners, 'leader');
        [$busyLeader] = $this->students($this->advancedSameTime, 'leader');
        $ownLeader = Enrolment::query()->where('dance_class_id', $this->target->id)->where('role', 'leader')->first()->user;
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');

        $this->take($advancedFollower)->assertStatus(422)->assertJsonPath('message', __('spots.wrong_role', ['role' => 'leader']));
        $this->take($beginnerLeader)->assertStatus(422)->assertJsonPath('message', __('spots.not_eligible'));
        $this->take($ownLeader)->assertStatus(422)->assertJsonPath('message', __('spots.own_class'));
        $this->take($busyLeader)->assertStatus(422)->assertJsonPath('message', __('spots.time_clash'));

        // Once they report the absence for their own class at that time, they may.
        $own = ClassSession::query()->where('dance_class_id', $this->advancedSameTime->id)->where('date', '2027-01-05')->first();
        Absence::query()->create(['user_id' => $busyLeader->id, 'class_session_id' => $own->id, 'noticed_at' => now(), 'late' => true]);
        $this->take($busyLeader)->assertCreated()->assertJsonPath('data.role', 'leader');

        $this->take($advancedLeader)->assertCreated();
        $this->take($advancedLeader)->assertStatus(422)->assertJsonPath('message', __('spots.already'));
        $this->take($advancedBoth)->assertCreated()->assertJsonPath('data.role', 'leader');

        $detail = $this->detail();
        $this->assertSame(['leader' => 3, 'follower' => 0, 'total' => 3], $detail['counts']['claimed']);
        $this->assertSame(10, $detail['counts']['coming']['leader']);
        $this->assertNull($detail['counts']['missing']);
        $this->assertNull($detail['open_spots']);
        $this->assertCount(3, $detail['covering']);
        $this->assertSame(
            [[$busyLeader->id, 'Advanced', true], [$advancedLeader->id, 'Advanced', true], [$advancedBoth->id, 'Advanced', true]],
            array_map(fn ($c) => [$c['user_id'], $c['level'], $c['higher_level']], $detail['covering']),
        );

        // The dashboard names them too.
        $dashboard = $this->actingAs($this->manager)->getJson('/api/manager/dashboard?days=2')->assertOk()->json('data');
        $this->assertCount(3, collect($dashboard)->firstWhere('id', $this->tuesday->id)['covering']);
    }

    public function test_spots_are_first_come_first_served(): void
    {
        $leaders = $this->students($this->advanced, 'leader', 4);
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');

        foreach (array_slice($leaders, 0, 3) as $leader) {
            $this->take($leader)->assertCreated();
        }
        $this->take($leaders[3])->assertStatus(422)->assertJsonPath('message', __('spots.none_open'));
        $this->assertSame(3, SpotClaim::query()->active()->count());
    }

    public function test_releasing_reopens_the_spot_until_the_class_starts(): void
    {
        [$a, $b] = $this->students($this->advanced, 'leader', 2);
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        $this->take($a)->assertCreated();

        $this->actingAs($a)->deleteJson("/api/student/sessions/{$this->tuesday->id}/spot")->assertNoContent();
        $this->assertSame(3, $this->detail()['open_spots']['count']);

        // Taking it again reuses the same row.
        $this->take($a)->assertCreated();
        $this->assertSame(1, SpotClaim::query()->count());

        $this->take($b)->assertCreated();
        CarbonImmutable::setTestNow('2027-01-05 18:05:00');
        $this->actingAs($b)->deleteJson("/api/student/sessions/{$this->tuesday->id}/spot")
            ->assertStatus(422)->assertJsonPath('message', __('spots.started'));

        // A manager can still free it. Nobody is told: the class is on.
        $claim = SpotClaim::query()->where('user_id', $b->id)->first();
        $this->actingAs($this->manager)->deleteJson("/api/manager/spots/{$claim->id}")->assertNoContent();
        $this->assertNotNull($claim->fresh()->released_at);
        $this->assertDatabaseMissing('outbox_messages', ['kind' => 'spot_freed']);

        // Before the class, the student is told not to come; not when they give it back themselves.
        CarbonImmutable::setTestNow('2027-01-05 17:00:00');
        $claim->fresh()->update(['released_at' => null]);
        $this->deleteJson("/api/manager/spots/{$claim->id}")->assertNoContent();
        $this->assertSame([$b->id], OutboxMessage::query()->where('kind', 'spot_freed')->pluck('user_id')->all());
    }

    public function test_late_absences_can_open_new_spots_but_never_remove_claims(): void
    {
        $leaders = $this->students($this->advanced, 'leader', 3);
        [$follower] = $this->students($this->advanced, 'follower');
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        foreach ($leaders as $leader) {
            $this->take($leader)->assertCreated();
        }

        // Two followers of the class report late: now there are 10 leaders and 8 followers.
        foreach (Enrolment::query()->where('dance_class_id', $this->target->id)->where('role', 'follower')->take(2)->get() as $e) {
            $this->actingAs($e->user)->postJson("/api/student/sessions/{$this->tuesday->id}/absence")->assertCreated()->assertJsonPath('data.late', true);
        }

        $detail = $this->detail();
        $this->assertSame(['role' => 'follower', 'count' => 2], $detail['open_spots']);
        $this->assertSame(3, SpotClaim::query()->active()->count());
        $this->take($follower)->assertCreated()->assertJsonPath('data.role', 'follower');
    }

    public function test_no_spots_when_blocked_cancelled_switched_off_or_individual(): void
    {
        [$leader] = $this->students($this->advanced, 'leader');
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');

        $this->tuesday->update(['open_spots_blocked' => true]);
        $this->assertNull($this->detail()['open_spots']);
        $this->take($leader)->assertStatus(422);
        $this->tuesday->update(['open_spots_blocked' => false]);

        $this->target->update(['open_spots_blocked' => true]);
        $this->assertNull($this->detail()['open_spots']);
        $this->target->update(['open_spots_blocked' => false]);

        Setting::current()->update(['open_spots_enabled' => false]);
        $this->assertNull($this->detail()['open_spots']);
        $this->actingAs($leader)->getJson('/api/student/spots')->assertJsonPath('enabled', false)->assertJsonCount(0, 'available');
        Setting::current()->update(['open_spots_enabled' => true]);

        $this->lindy->update(['partnered' => false]);
        $this->assertNull($this->detail()['open_spots']);
        $this->lindy->update(['partnered' => true]);

        $this->assertSame(3, $this->detail()['open_spots']['count']);
    }

    public function test_the_school_chooses_from_how_many_missing_spots_are_offered(): void
    {
        $this->schoolMail();
        [$first, $second] = $this->students($this->advanced, 'leader', 2);
        SpotAlert::query()->create(['user_id' => $second->id, 'dance_class_id' => $this->target->id]);
        $settings = fn (int $from) => $this->actingAs($this->manager)->putJson('/api/manager/settings', ['open_spots_from' => $from]);
        $this->actingAs($this->manager)->getJson('/api/manager/settings')->assertJsonPath('open_spots_from', 1);
        $settings(0)->assertJsonValidationErrors('open_spots_from');

        // Three are missing: from four, nobody sees them nor is told.
        $settings(4)->assertOk()->assertJsonPath('open_spots_from', 4);
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        $this->assertSame(['role' => 'leader', 'count' => 3], $this->detail()['counts']['missing']);
        $this->assertNull($this->detail()['open_spots']);
        $this->actingAs($first)->getJson('/api/student/spots')->assertJsonCount(0, 'available');
        $this->take($first)->assertStatus(422)->assertJsonPath('message', __('spots.none_open'));
        app(SpotAlerts::class)->run();
        $this->assertDatabaseEmpty('spot_alert_sends');

        // From three they open, and the rest stay open once the first is taken.
        $settings(3)->assertOk();
        app(SpotAlerts::class)->run();
        $this->assertDatabaseHas('spot_alert_sends', ['user_id' => $second->id, 'class_session_id' => $this->tuesday->id]);
        $this->take($first)->assertCreated();
        $this->assertSame(['role' => 'leader', 'count' => 2], $this->detail()['open_spots']);
        $this->actingAs($second)->getJson('/api/student/spots')->assertJsonCount(1, 'available');
    }

    public function test_someone_added_by_hand_counts_as_one_less_missing(): void
    {
        Setting::current()->update(['open_spots_from' => 3]);
        [$helper] = $this->students($this->advanced, 'leader');
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        $this->assertNotNull($this->detail()['open_spots']);
        SpotClaim::query()->create(['user_id' => $helper->id, 'class_session_id' => $this->tuesday->id, 'role' => 'leader', 'claimed_at' => now(), 'added_by' => $this->manager->id]);
        $this->assertNull($this->detail()['open_spots']);

        // The statistics count as offered only what was.
        CarbonImmutable::setTestNow('2027-01-05 20:00:00');
        $offered = fn () => $this->actingAs($this->manager)->getJson("/api/manager/stats/classes/{$this->target->id}?term_id={$this->winter->id}")->assertOk()->json('totals.spots_offered');
        $this->assertSame(1, $offered());
        Setting::current()->update(['open_spots_from' => 1]);
        $this->assertSame(3, $offered());
    }

    public function test_student_sees_open_spots_and_taken_spots_in_the_calendar(): void
    {
        [$leader] = $this->students($this->advanced, 'leader');
        [$beginner] = $this->students($this->beginners, 'leader');

        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        $this->actingAs($beginner)->getJson('/api/student/spots')->assertJsonCount(0, 'available');
        $this->actingAs($leader)->getJson('/api/student/spots')
            ->assertOk()
            ->assertJsonPath('available.0.id', $this->tuesday->id)
            ->assertJsonPath('available.0.open', ['role' => 'leader', 'count' => 3]);

        $this->take($leader)->assertCreated();
        $this->getJson('/api/student/spots')->assertJsonCount(0, 'available')->assertJsonPath('mine.0.session.id', $this->tuesday->id);

        $this->getJson('/api/student/sessions?from=2027-01-05&to=2027-01-06')
            ->assertJsonPath('data.0.id', $this->tuesday->id)
            ->assertJsonPath('data.0.my_spot.role', 'leader')
            ->assertJsonPath('data.0.my_role', 'leader')
            ->assertJsonPath('data.0.can_report', false)
            ->assertJsonPath('data.1.class.id', $this->advanced->id);
    }

    public function test_a_student_on_a_pause_is_not_offered_a_spot_nor_told_of_it(): void
    {
        [$leader] = $this->students($this->advanced, 'leader');
        $leader->pauses()->create(['starts_on' => '2027-01-01', 'ends_on' => '2027-01-05']);
        SpotAlert::query()->create(['user_id' => $leader->id, 'dance_class_id' => $this->target->id]);
        $this->schoolMail();
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');

        $this->assertSame(0, app(SpotAlerts::class)->run());
        $this->actingAs($leader)->getJson('/api/student/spots')->assertOk()->assertJsonPath('available', [])
            ->assertJsonPath('pause', ['starts_on' => '2027-01-01', 'ends_on' => '2027-01-05']);
        $this->take($leader)->assertStatus(422)->assertJsonPath('message', 'You are on a pause that day.');

        $leader->pauses()->update(['starts_on' => '2027-01-07', 'ends_on' => null]);
        // Not the reason yet: its first day is further off than any open spot.
        $this->getJson('/api/student/spots')->assertOk()->assertJsonPath('pause', null);
        $leader->pauses()->delete();
        $this->assertSame(1, app(SpotAlerts::class)->run());
        $this->take($leader)->assertCreated();
    }

    public function test_looking_for_who_to_tell_takes_the_same_queries_however_many_wait(): void
    {
        $this->schoolMail();
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        // Followers: they wait for this class, but the spot is for a leader.
        $wait = fn (int $n) => array_map(fn (User $u) => SpotAlert::query()->create(['user_id' => $u->id, 'dance_class_id' => $this->target->id]), $this->students($this->advanced, 'follower', $n));
        $queries = function (): int {
            DB::flushQueryLog();
            app(SpotAlerts::class)->run();

            return count(DB::getQueryLog());
        };
        DB::enableQueryLog();
        $wait(1);
        $queries(); // what is only read the first time
        $one = $queries();
        $wait(9);
        $this->assertSame($one, $queries());
    }

    private function schoolMail(): void
    {
        Mail::fake();
        Setting::current()->update(['mail_driver' => 'smtp', 'mail_host' => 'smtp.example.com', 'mail_port' => 587, 'mail_from_address' => 'school@example.com']);
    }

    public function test_a_spot_given_back_by_a_pause_is_told_to_whoever_waits(): void
    {
        [$first, $waiting] = $this->students($this->advanced, 'leader', 2);
        SpotAlert::query()->create(['user_id' => $waiting->id, 'dance_class_id' => $this->target->id]);
        CarbonImmutable::setTestNow('2027-01-05 15:00:00');
        foreach ([$first, ...$this->students($this->advanced, 'leader', 2)] as $leader) {
            $this->take($leader)->assertCreated();
        }
        $this->schoolMail();
        $this->assertSame(0, app(SpotAlerts::class)->run());

        $this->actingAs($this->manager)->postJson("/api/manager/students/{$first->id}/pauses", ['starts_on' => '2027-01-05', 'ends_on' => null])->assertCreated();
        $this->assertDatabaseHas('outbox_messages', ['user_id' => $waiting->id, 'kind' => 'open_spot']);
        // And whoever loses it hears it too, once.
        $this->assertDatabaseHas('outbox_messages', ['user_id' => $first->id, 'kind' => 'pause_spots', 'subject' => 'You no longer have your spot: Lindy hop Intermediate']);
        $this->putJson('/api/manager/pauses/'.$first->pauses()->sole()->id, ['starts_on' => '2027-01-05', 'ends_on' => '2027-01-31'])->assertOk();
        $this->assertSame(1, OutboxMessage::query()->where('kind', 'pause_spots')->count());
    }
}
