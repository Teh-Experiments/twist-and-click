<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Event;
use App\Models\OutboxMessage;
use App\Models\PartnerRequest;
use App\Models\SpotAlert;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\Support\SmallSchoolTestCase;

/**
 * Accounts and classes that were switched off: no emails, and no place in
 * the lists and figures. Ana left the school; Eva did not. Both are still in
 * Lindy hop, and so are its two teachers, of whom one left.
 */
class InactivePeopleTest extends SmallSchoolTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'smtp.example.com']);
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->eva, 'follower');
        $this->lindy->teachers()->attach([
            User::factory()->teacher()->create(['name' => 'Tom'])->id,
            User::factory()->teacher()->inactive()->create(['name' => 'Tina'])->id,
        ]);
        $this->ana->update(['active' => false]);
        $this->actingAs($this->manager);
    }

    /** Another weekly class of the same level. */
    private function lindyOnFridays(): DanceClass
    {
        return tap($this->lindy->replicate()->fill(['weekday' => 5]))->save();
    }

    /** @return list<string> who an email of this kind is on its way to, or was sent to */
    private function written(string $kind): array
    {
        return OutboxMessage::query()->with('user')->where('kind', $kind)->get()->pluck('user.name')->unique()->sort()->values()->all();
    }

    public function test_a_cancelled_class_is_told_to_those_still_at_the_school(): void
    {
        $this->patchJson('/api/manager/sessions/'.$this->sessionOn('2027-01-12')->id, ['status' => 'cancelled', 'notify' => true])
            ->assertOk()->assertJsonPath('emails.sent', 1)->assertJsonPath('emails.teachers', 1);
        $this->assertSame(['Eva', 'Tom'], $this->written('cancellation'));
    }

    public function test_so_is_a_holiday(): void
    {
        $this->postJson('/api/manager/holidays', ['name' => 'Snow', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-12', 'notify' => true])
            ->assertCreated()->assertJsonPath('emails', 2);
        $this->assertSame(['Eva', 'Tom'], $this->written('cancellation'));
    }

    public function test_so_is_a_change_of_time(): void
    {
        $this->putJson('/api/manager/classes/'.$this->lindy->id, [
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'room_id' => $this->lindy->room_id,
            'weekday' => 2, 'starts_at' => '20:00', 'duration_minutes' => 60, 'from' => '2027-01-12', 'notify' => true,
        ])->assertOk()->assertJsonPath('emails.sent', 1)->assertJsonPath('emails.teachers', 1);
        $this->assertSame(['Eva', 'Tom'], $this->written('schedule_change'));
    }

    public function test_so_is_an_event(): void
    {
        $this->postJson('/api/manager/events', [
            'name' => 'Social', 'kind' => 'social', 'state' => 'published', 'notify' => true, 'dates' => [['starts_on' => '2027-01-23']],
        ])->assertCreated();
        $this->assertSame(['Ben', 'Eva'], $this->written('event'));
        $this->assertSame(1, Event::query()->count());
    }

    public function test_only_managers_still_at_the_school_hear_that_a_teacher_cannot_come(): void
    {
        $this->manager->update(['name' => 'Mia']);
        User::factory()->manager()->inactive()->create(['name' => 'Max']);
        $this->actingAs(User::query()->where('name', 'Tom')->firstOrFail())
            ->postJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-12')->id.'/away')->assertCreated();
        $this->assertSame(['Mia'], $this->written('teacher_away'));
    }

    public function test_only_students_still_at_the_school_hear_about_an_open_spot(): void
    {
        $twin = $this->lindyOnFridays();
        $cris = User::factory()->create(['name' => 'Cris']);
        foreach ([$this->ben, $cris] as $student) {
            $this->enrol($student, 'leader', $twin);
            SpotAlert::query()->create(['user_id' => $student->id, 'dance_class_id' => $this->lindy->id]);
        }
        $cris->update(['active' => false]);
        CarbonImmutable::setTestNow('2027-01-12 17:00:00');
        app(SpotAlerts::class)->run();
        $this->assertSame(['Ben'], $this->written('open_spot'));
    }

    public function test_a_class_that_is_no_longer_taught_offers_no_open_spot_emails(): void
    {
        $offered = fn () => $this->actingAs($this->eva)->getJson('/api/student/spot-alerts')->assertOk()->json('data.*.class.id');
        $twin = $this->lindyOnFridays();
        $this->assertSame([$twin->id], $offered());
        $twin->update(['active' => false]);
        $this->assertSame([], $offered());
    }

    public function test_the_managers_figures_leave_them_out(): void
    {
        User::query()->whereIn('id', [$this->ana->id, $this->eva->id])->update(['invited_at' => now(), 'weeks_in_a_row' => 4, 'achievements_checked_at' => now()]);
        foreach ([$this->ana, $this->eva] as $student) {
            $student->achievements()->create(['badge' => 'classes', 'step' => 1, 'earned_at' => now()]);
        }
        $this->getJson('/api/manager/dashboard')->assertOk()->assertJsonPath('attention.pending_invitations', 1);
        $this->getJson('/api/manager/badges')->assertOk()
            ->assertJsonPath('figures.students', 2)->assertJsonPath('figures.earned_lately', 1)->assertJsonPath('figures.on_a_run', 1);
    }

    public function test_a_request_for_a_partner_who_left_has_nobody_to_link(): void
    {
        $this->enrol($this->ben, 'leader');
        $ask = fn (User $from, string $email) => PartnerRequest::query()->create([
            'user_id' => $from->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'partner_email' => $email,
        ]);
        $toAna = $ask($this->ben, 'ana@example.com');
        // Ana's own request is not shown at all.
        $ask($this->ana, 'ben@example.com');
        $this->getJson('/api/manager/partner-requests')->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $toAna->id)->assertJsonPath('data.0.partner', null);
        $this->postJson("/api/manager/partner-requests/$toAna->id/approve")
            ->assertUnprocessable()->assertJsonPath('message', __('couples.no_student', ['email' => 'ana@example.com']));
    }

    public function test_only_students_and_classes_still_there_are_renewed_or_expected_to_pay(): void
    {
        $this->enrol($this->eva, 'follower', $this->balboa);
        $this->balboa->update(['active' => false]);
        $this->term->prices()->create(['price_unit' => 'term', 'price' => 50]);
        $spring = Term::query()->create(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-04-30', 'period' => 'monthly']);

        $this->assertSame(['Eva'], $this->getJson("/api/manager/terms/$spring->id/renewable?from_term_id={$this->term->id}")
            ->assertOk()->assertJsonCount(1, 'students.0.classes')->json('students.*.name'));
        $terms = collect($this->getJson('/api/manager/stats/income?year=2027')->assertOk()->json('terms'))->keyBy('term.name');
        $this->assertSame([0, 1], [$terms['Spring']['enrolments'], $terms['Spring']['to_renew']]);
    }

    public function test_the_first_steps_of_a_school_count_only_what_is_in_use(): void
    {
        $steps = fn () => $this->getJson('/api/manager/dashboard')->assertOk()->json('setup');
        $this->assertSame([true, true, true], [$steps()['disciplines'], $steps()['classes'], $steps()['students']]);
        foreach ([$this->lindy, $this->solo, $this->balboa] as $class) {
            $class->discipline->update(['active' => false]);
            $class->update(['active' => false]);
        }
        User::query()->where('role', 'student')->update(['active' => false]);
        $this->assertSame([false, false, false], [$steps()['disciplines'], $steps()['classes'], $steps()['students']]);
    }

    public function test_someone_who_left_does_not_drift_away(): void
    {
        $this->enrol($this->ben, 'leader');
        CarbonImmutable::setTestNow('2027-02-25 10:00:00');
        app(SessionScheduler::class)->syncAll();
        foreach (['2027-02-09', '2027-02-16', '2027-02-23'] as $day) {
            foreach ([$this->ana, $this->eva] as $student) {
                $student->absences()->create(['class_session_id' => $this->sessionOn($day)->id, 'late' => false, 'noticed_at' => now()]);
            }
        }
        $this->assertSame(['Eva'], $this->getJson('/api/manager/students/drifting')->assertOk()->json('data.*.name'));
        $this->assertSame(0, SpotClaim::query()->count());
    }
}
