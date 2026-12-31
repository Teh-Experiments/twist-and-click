<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\Achievement;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RecoveryUse;
use App\Models\Setting;
use App\Models\SpotAlert;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Achievements\Achievements;
use App\Support\Achievements\Catalogue;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\Support\SomeoneElseFirst;
use Tests\TestCase;

/**
 * Students' badges. Today is Monday 2027-01-18. Fran took Lindy hop
 * Beginners on Tuesdays all autumn (18 classes, September to December) as a
 * follower; in January, Lindy hop Intermediate on Thursdays and Balboa on
 * Tuesdays as a leader. In October she missed one class with notice in time
 * and made it up that week; in November she gave one late notice. In January
 * she covered a spot in Beginners, taken an hour and a half before class.
 */
class AchievementsTest extends TestCase
{
    use MakesSchool, RefreshDatabase, SomeoneElseFirst;

    private User $fran;

    private DanceClass $beginners;

    private DanceClass $intermediate;

    private DanceClass $balboa;

    private Term $autumn;

    private Term $january;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2026-08-20 08:00:00');
        $this->makeSchool();
        $this->beginners = $this->makeClass();
        $this->intermediate = $this->makeClass(level: 'Intermediate', weekday: 4, position: 2);
        $this->balboa = $this->makeClass('Balboa', at: '20:30');
        $this->autumn = $this->makeTerm('Autumn', '2026-09-01', '2026-12-31', 'quarterly');
        $this->january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        app(SessionScheduler::class)->syncAll();

        $this->fran = User::factory()->create(['name' => 'Fran']);
        $this->enrol($this->fran, 'follower', $this->beginners, $this->autumn);
        $this->enrol($this->fran, 'follower', $this->intermediate, $this->january);
        $this->enrol($this->fran, 'leader', $this->balboa, $this->january);
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');

        $this->absent($this->beginners, '2026-10-13');
        RecoveryUse::query()->create(['user_id' => $this->fran->id, 'used_on' => '2026-10-16']);
        $this->absent($this->beginners, '2026-11-10', late: true);
        SpotClaim::query()->create([
            'user_id' => $this->fran->id, 'class_session_id' => $this->sessionOn('2027-01-05', $this->beginners)->id,
            'role' => 'follower', 'claimed_at' => '2027-01-05 16:30:00',
        ]);
    }

    private function absent(DanceClass $class, string $date, bool $late = false): void
    {
        Absence::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->sessionOn($date, $class)->id, 'noticed_at' => now(), 'late' => $late]);
    }

    /** @return array<string, list<int>> The steps earned, by badge. */
    private function earned(?User $student = null): array
    {
        return Achievement::query()->where('user_id', ($student ?? $this->fran)->id)->orderBy('step')->get()
            ->groupBy('badge')->map(fn ($rows) => $rows->pluck('step')->all())->all();
    }

    public function test_badges_come_from_the_history_with_their_real_dates(): void
    {
        $res = $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk();

        $this->assertEqualsCanonicalizing([
            'classes' => [1, 10], 'solid_term' => [1], 'weeks' => [4, 8], 'full_month' => [1, 2, 3],
            'spot_saver' => [1], 'rescue' => [1], 'made_up' => [1], 'new_style' => [2], 'both_roles' => [1],
            'double_bill' => [1], 'level_up' => [1], 'terms' => [2],
        ], $this->earned());
        $res->assertJsonPath('enabled', true)->assertJsonPath('hidden', false)
            ->assertJsonPath('total', 16)
            ->assertJsonPath('since', '2026-09-01')
            ->assertJsonPath('run', ['current' => 9, 'longest' => 10, 'paused' => false])
            // "Guest" is a surprise not earned yet: counted, not shown.
            ->assertJsonPath('secrets', 1)
            ->assertJsonCount(15, 'badges')
            ->assertJsonCount(16, 'unseen')
            ->assertJsonPath('unseen.0', ['ref' => 'classes', 'step' => 1])
            ->assertJsonPath('families', ['showing_up', 'steady', 'team_player', 'exploring', 'growing', 'loyalty']);

        $badge = fn (string $key) => collect($res->json('badges'))->firstWhere('key', $key);
        $this->assertSame([['step' => 1, 'earned_on' => '2026-09-01'], ['step' => 10, 'earned_on' => '2026-11-03']], $badge('classes')['earned']);
        $this->assertSame(['value' => 22, 'target' => 25], $badge('classes')['progress']);
        $this->assertSame(['value' => 9, 'target' => 12], $badge('weeks')['progress']);
        // Months and terms are earned on their last class: September, October (the notice was made up) and December.
        $this->assertSame(['2026-09-29', '2026-10-27', '2026-12-29'], array_column($badge('full_month')['earned'], 'earned_on'));
        $this->assertSame('2026-12-29', $badge('solid_term')['earned'][0]['earned_on']);
        $this->assertNull($badge('solid_term')['progress']);
        $this->assertSame('2027-01-07', $badge('level_up')['earned'][0]['earned_on']);
        $this->assertSame(['value' => 0, 'target' => 1], $badge('anniversary')['progress']);
        $this->assertSame([], $badge('reliable')['earned']);
        $this->assertTrue($badge('rescue')['surprise']);
        $this->assertNull($badge('guest'));
    }

    /** A recovery has a day and no time: in America, midnight in London is still the day before. */
    public function test_a_recovery_badge_has_the_day_of_the_school(): void
    {
        foreach (['America/Los_Angeles', 'Pacific/Auckland'] as $timezone) {
            Setting::query()->firstOrFail()->update(['timezone' => $timezone]);
            Achievement::query()->delete();
            $badges = $this->actingAs($this->fran->fresh())->getJson('/api/student/achievements')->assertOk()->json('badges');

            $this->assertSame('2026-10-16', collect($badges)->firstWhere('key', 'made_up')['earned'][0]['earned_on'], $timezone);
        }
    }

    public function test_new_badges_are_shown_once_and_never_earned_twice(): void
    {
        $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertJsonCount(16, 'unseen');
        $this->postJson('/api/student/achievements/seen')->assertNoContent();

        $this->getJson('/api/student/achievements')->assertOk()->assertJsonCount(0, 'unseen')->assertJsonPath('total', 16);
        $this->assertSame(16, Achievement::query()->count());
        $this->assertNotNull($this->fran->fresh()->achievements_checked_at);
    }

    public function test_a_badge_is_never_taken_away(): void
    {
        $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk();
        SpotClaim::query()->delete();

        $res = $this->getJson('/api/student/achievements')->assertOk();

        $this->assertSame([1], $this->earned()['rescue']);
        $this->assertSame([1], $this->earned()['double_bill']);
        $this->assertNotNull(collect($res->json('badges'))->firstWhere('key', 'rescue'));
    }

    public function test_a_notice_in_time_costs_nothing_once_made_up_and_a_late_one_does(): void
    {
        RecoveryUse::query()->delete();

        $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk();

        // Not made up: October is not a full month, and 16 of 18 is under nine in ten.
        $this->assertSame([1, 2], $this->earned()['full_month']);
        $this->assertArrayNotHasKey('solid_term', $this->earned());
        $this->assertArrayNotHasKey('made_up', $this->earned());
        // The run is paused by the notice, not ended: still ten weeks before the late one.
        $this->assertSame([4, 8], $this->earned()['weeks']);
    }

    public function test_a_term_without_late_notices_is_reliable(): void
    {
        Absence::query()->where('late', true)->delete();

        $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk()
            ->assertJsonPath('run.current', 20);

        $this->assertSame([1], $this->earned()['reliable']);
        $this->assertSame([1, 2, 3, 4], $this->earned()['full_month']);
        $this->assertSame([4, 8, 12], $this->earned()['weeks']);
    }

    public function test_two_levels_started_together_are_no_step_up(): void
    {
        $gus = User::factory()->create();
        $this->enrol($gus, 'leader', $this->beginners, $this->autumn);
        $this->enrol($gus, 'leader', $this->intermediate, $this->autumn);

        $this->actingAs($gus)->getJson('/api/student/achievements')->assertOk();

        $earned = $this->earned($gus);
        $this->assertArrayNotHasKey('level_up', $earned);
        $this->assertArrayNotHasKey('both_roles', $earned);
        // Tuesday and Thursday are different days.
        $this->assertArrayNotHasKey('double_bill', $earned);
    }

    public function test_the_school_switches_families_or_everything_off(): void
    {
        Setting::current()->update(['achievement_families_off' => ['steady', 'exploring']]);
        $res = $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk();

        $res->assertJsonPath('families', ['showing_up', 'team_player', 'growing', 'loyalty'])->assertJsonPath('secrets', 0);
        $this->assertArrayNotHasKey('weeks', $this->earned());
        $this->assertArrayNotHasKey('new_style', $this->earned());
        $this->assertSame(['showing_up', 'team_player', 'growing', 'loyalty'], collect($res->json('badges'))->pluck('family')->unique()->values()->all());

        Setting::current()->update(['achievements_enabled' => false]);
        Achievement::query()->delete();
        $this->getJson('/api/student/achievements')->assertOk()->assertExactJson(['enabled' => false]);
        $this->assertSame(0, Achievement::query()->count());
        $this->assertSame(0, app(Achievements::class)->refreshStale());
        $this->getJson('/api/session')->assertJsonPath('school.achievements', false);
    }

    public function test_a_student_can_hide_achievements_and_managers_still_see_them(): void
    {
        $this->actingAs($this->fran)->putJson('/api/student/achievements/preferences', ['hidden' => true])
            ->assertOk()->assertExactJson(['enabled' => true, 'hidden' => true]);
        $this->getJson('/api/student/achievements')->assertExactJson(['enabled' => true, 'hidden' => true]);

        $seen = app(Achievements::class)->present($this->fran->fresh(), forManager: true);
        $this->assertSame(16, $seen['total']);
        $this->assertSame([], $seen['unseen']);

        $this->putJson('/api/student/achievements/preferences', ['hidden' => false])->assertOk()->assertJsonPath('total', 16);
    }

    public function test_a_student_pins_the_badges_they_have_one_at_a_time(): void
    {
        $url = '/api/student/achievements/preferences';
        $this->actingAs($this->fran)->putJson($url, ['pin' => 'weeks'])->assertOk()->assertJsonPath('pinned', ['weeks'])->assertJsonPath('hidden', false);
        // From another device, which had not seen the first.
        $this->putJson($url, ['pin' => 'classes'])->assertJsonPath('pinned', ['weeks', 'classes']);
        $this->putJson($url, ['pin' => 'classes'])->assertJsonPath('pinned', ['weeks', 'classes']);
        // One they don't have is not shown.
        $this->putJson($url, ['pin' => 'guest'])->assertOk()->assertJsonPath('pinned', ['weeks', 'classes']);
        $this->putJson($url, ['unpin' => 'weeks'])->assertJsonPath('pinned', ['classes']);
        $this->putJson($url, ['pin' => 'DROP TABLE'])->assertStatus(422);
        $this->getJson('/api/student/achievements')->assertJsonPath('pinned', ['classes']);
    }

    public function test_a_badge_pinned_from_two_devices_at_once_keeps_both(): void
    {
        $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk();
        $this->someoneElseFirst('users', fn () => User::query()->whereKey($this->fran->id)->update(['pinned_badges' => ['classes']]));
        $this->putJson('/api/student/achievements/preferences', ['pin' => 'weeks'])->assertOk()->assertJsonPath('pinned', ['classes', 'weeks']);
    }

    public function test_five_badges_can_be_pinned_at_most(): void
    {
        $keys = array_column(Catalogue::all(), 'key');
        foreach ($keys as $key) {
            Achievement::query()->firstOrCreate(['user_id' => $this->fran->id, 'badge' => $key, 'step' => 1], ['earned_at' => now()]);
        }
        $this->fran->forceFill(['pinned_badges' => array_slice($keys, 0, 5)])->save();
        $this->actingAs($this->fran)->putJson('/api/student/achievements/preferences', ['pin' => $keys[5]])->assertStatus(422)->assertJsonValidationErrorFor('pinned');
        $this->assertSame(array_slice($keys, 0, 5), $this->fran->fresh()->pinned_badges);
    }

    public function test_all_set_with_the_calendar_link_and_an_alert(): void
    {
        $this->actingAs($this->fran)->getJson('/api/student/calendar-link')->assertOk();
        $this->getJson('/api/student/achievements')->assertOk();
        $this->assertArrayNotHasKey('all_set', $this->earned());

        SpotAlert::query()->create(['user_id' => $this->fran->id, 'dance_class_id' => $this->beginners->id]);
        $res = $this->getJson('/api/student/achievements')->assertOk();

        $this->assertSame([1], $this->earned()['all_set']);
        $this->assertSame('2027-01-18', collect($res->json('badges'))->firstWhere('key', 'all_set')['earned'][0]['earned_on']);
    }

    public function test_an_anniversary_and_spots_in_three_classes(): void
    {
        $next = $this->makeTerm('Autumn 27', '2027-09-01', '2027-12-31', 'quarterly');
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->fran, 'follower', $this->intermediate, $next);
        // In January she had left Intermediate by the day she covered a spot there.
        Enrolment::query()->where('dance_class_id', $this->intermediate->id)->where('term_id', $this->january->id)->update(['ends_on' => '2027-01-27']);
        foreach ([[$this->balboa, '2027-09-07'], [$this->beginners, '2027-09-07']] as [$class, $date]) {
            SpotClaim::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->sessionOn($date, $class)->id, 'role' => 'follower', 'claimed_at' => '2027-09-01 10:00:00']);
        }
        SpotClaim::query()->create(['user_id' => $this->fran->id, 'class_session_id' => $this->sessionOn('2027-01-28', $this->intermediate)->id, 'role' => 'follower', 'claimed_at' => '2027-01-20 10:00:00']);
        CarbonImmutable::setTestNow('2027-09-10 10:00:00');

        $res = $this->actingAs($this->fran)->getJson('/api/student/achievements')->assertOk();

        $earned = $this->earned();
        $this->assertSame([1], $earned['anniversary']);
        $this->assertSame([1], $earned['guest']);
        // A third term is no step: the steps are 2, 4, 8 and 12.
        $this->assertSame([2], $earned['terms']);
        // January ended without another late notice.
        $this->assertSame([1], $earned['reliable']);
        $res->assertJsonPath('secrets', 0);
        $this->assertSame(['value' => 1, 'target' => 2], collect($res->json('badges'))->firstWhere('key', 'anniversary')['progress']);
    }

    public function test_students_nobody_looked_at_are_checked_in_the_background(): void
    {
        User::factory()->manager()->create();
        User::factory()->create(['active' => false]);

        $this->assertSame(1, app(Achievements::class)->refreshStale());
        $this->assertSame([1, 10], $this->earned()['classes']);
        $this->assertSame(0, app(Achievements::class)->refreshStale());

        CarbonImmutable::setTestNow('2027-01-19 11:00:00');
        $this->assertSame(1, app(Achievements::class)->refreshStale());
    }

    public function test_managers_set_the_switches(): void
    {
        $manager = User::factory()->manager()->create();
        $body = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en'];

        $this->actingAs($manager)->putJson('/api/manager/settings', $body + ['achievement_families_off' => ['loyalty']])
            ->assertOk()->assertJsonPath('achievements_enabled', true)->assertJsonPath('achievement_families_off', ['loyalty']);
        $this->putJson('/api/manager/settings', $body + ['achievement_families_off' => ['points']])->assertStatus(422);
        $this->putJson('/api/manager/settings', $body + ['achievements_enabled' => false])->assertOk()->assertJsonPath('achievements_enabled', false);
        $this->getJson('/api/session')->assertJsonPath('school.achievements', false);
        $this->getJson('/api/student/achievements')->assertStatus(403);
    }
}
