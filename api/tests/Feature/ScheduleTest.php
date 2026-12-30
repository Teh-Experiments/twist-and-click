<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\Discipline;
use App\Models\Holiday;
use App\Models\Level;
use App\Models\Room;
use App\Models\User;
use App\Support\Schedule\TimetableLock;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * Terms, weekly classes, holidays and the dated sessions built from them.
 * "Today" is fixed at Monday 2027-01-04 in Madrid.
 */
class ScheduleTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private Discipline $lindy;

    private Level $beginners;

    private Room $room;

    protected function setUp(): void
    {
        parent::setUp();
        CarbonImmutable::setTestNow('2027-01-04 10:00:00');
        $this->makeSchool();
        $this->actingAs(User::factory()->manager()->create());

        $this->lindy = Discipline::query()->create(['name' => 'Lindy hop', 'partnered' => true]);
        $this->beginners = $this->lindy->levels()->create(['name' => 'Beginners', 'position' => 1]);
        $this->room = Room::query()->create(['name' => 'Big room']);
    }

    private function term(string $from = '2027-01-04', string $to = '2027-03-31'): array
    {
        return $this->postJson('/api/manager/terms', [
            'name' => 'Winter', 'starts_on' => $from, 'ends_on' => $to, 'period' => 'quarterly',
        ])->assertCreated()->json();
    }

    private function classData(array $overrides = []): array
    {
        return $overrides + [
            'discipline_id' => $this->lindy->id,
            'level_id' => $this->beginners->id,
            'room_id' => $this->room->id,
            'weekday' => 2, // Tuesday
            'starts_at' => '19:30',
            'duration_minutes' => 75,
            'teacher_name' => 'Marta',
        ];
    }

    private function statusOn(string $date): string
    {
        return ClassSession::query()->where('date', $date)->firstOrFail()->status->value;
    }

    private function dates(): array
    {
        return ClassSession::query()->orderBy('date')->get()->map(fn ($s) => $s->date->toDateString())->all();
    }

    public function test_sessions_are_created_on_the_class_weekday_through_the_term(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();

        $this->assertSame(['2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'], $this->dates());
    }

    public function test_session_times_follow_the_school_time_zone_across_daylight_saving(): void
    {
        $this->term('2027-03-01', '2027-04-30');
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();

        // Madrid is UTC+1 in winter and UTC+2 after 28 March 2027.
        $winter = ClassSession::query()->where('date', '2027-03-02')->firstOrFail();
        $summer = ClassSession::query()->where('date', '2027-04-06')->firstOrFail();
        $this->assertSame('2027-03-02 18:30', $winter->starts_at->format('Y-m-d H:i'));
        $this->assertSame('2027-04-06 17:30', $summer->starts_at->format('Y-m-d H:i'));
        $this->assertSame('18:45', $summer->ends_at->format('H:i'));

        $this->getJson('/api/manager/sessions?from=2027-04-06&to=2027-04-06')
            ->assertJsonPath('data.0.start', '19:30')
            ->assertJsonPath('data.0.end', '20:45')
            ->assertJsonPath('data.0.class.discipline.name', 'Lindy hop')
            // Nobody is enrolled yet; the calendar shows "0 of 0" and no missing role.
            ->assertJsonPath('data.0.counts', ['enrolled' => 0, 'coming' => 0, 'claimed' => 0, 'visitors' => 0, 'missing' => null])
            ->assertJsonPath('timezone', 'Europe/Madrid');
    }

    public function test_creating_a_term_after_the_classes_also_builds_sessions(): void
    {
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();
        $this->assertSame([], $this->dates());

        $this->term('2027-01-04', '2027-01-17');
        $this->assertSame(['2027-01-05', '2027-01-12'], $this->dates());
    }

    public function test_terms_cannot_overlap(): void
    {
        $this->term('2027-01-04', '2027-03-31');

        $this->postJson('/api/manager/terms', [
            'name' => 'Spring', 'starts_on' => '2027-03-15', 'ends_on' => '2027-06-30', 'period' => 'quarterly',
        ])->assertJsonValidationErrors('starts_on');
    }

    public function test_holidays_cancel_sessions_and_removing_them_restores_the_sessions(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();

        $holiday = $this->postJson('/api/manager/holidays', [
            'name' => 'Winter break', 'starts_on' => '2027-01-11', 'ends_on' => '2027-01-13',
        ])->assertCreated()->json();

        $session = ClassSession::query()->where('date', '2027-01-12')->firstOrFail();
        $this->assertSame('cancelled', $session->status->value);
        $this->assertSame('holiday', $session->cancel_reason->value);

        $this->getJson('/api/manager/sessions?from=2027-01-12&to=2027-01-12')
            ->assertJsonPath('data.0.holiday.name', 'Winter break');

        // Moving the holiday restores the old date and cancels the new one.
        $this->putJson("/api/manager/holidays/{$holiday['id']}", [
            'name' => 'Winter break', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19',
        ])->assertOk();
        $this->assertSame('scheduled', $this->statusOn('2027-01-12'));
        $this->assertSame('cancelled', $this->statusOn('2027-01-19'));

        $this->deleteJson("/api/manager/holidays/{$holiday['id']}")->assertOk();
        $this->assertSame(0, ClassSession::query()->where('status', 'cancelled')->count());
    }

    public function test_classes_added_later_respect_existing_holidays(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $this->postJson('/api/manager/holidays', ['name' => 'Fiesta', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19']);
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();

        $this->assertSame('cancelled', $this->statusOn('2027-01-19'));
    }

    public function test_manager_can_cancel_and_restore_one_session(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $classId = $this->postJson('/api/manager/classes', $this->classData())->json('data.id');
        $session = ClassSession::query()->where('date', '2027-01-12')->firstOrFail();

        $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'cancelled', 'open_spots_blocked' => true])
            ->assertJsonPath('data.status', 'cancelled')
            ->assertJsonPath('data.cancel_reason', 'manual')
            ->assertJsonPath('data.open_spots_blocked', true);

        // Editing the class keeps the manual cancellation.
        $this->putJson("/api/manager/classes/$classId", $this->classData(['starts_at' => '20:00']))->assertOk();
        $this->assertSame('cancelled', $session->fresh()->status->value);
        $this->assertSame('20:00', $session->fresh()->starts_at->setTimezone('Europe/Madrid')->format('H:i'));

        $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'scheduled'])
            ->assertJsonPath('data.status', 'scheduled');
    }

    public function test_a_session_on_a_holiday_cannot_be_restored_by_hand(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $this->postJson('/api/manager/holidays', ['name' => 'Fiesta', 'starts_on' => '2027-01-19', 'ends_on' => '2027-01-19']);
        $this->postJson('/api/manager/classes', $this->classData());
        $session = ClassSession::query()->where('date', '2027-01-19')->firstOrFail();

        $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'scheduled'])->assertStatus(422);
    }

    public function test_changing_the_weekday_moves_future_sessions_and_keeps_past_ones(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $classId = $this->postJson('/api/manager/classes', $this->classData())->json('data.id');

        // Two weeks later, the class moves to Thursday.
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
        $this->putJson("/api/manager/classes/$classId", $this->classData(['weekday' => 4]))->assertOk();

        $this->assertSame(['2027-01-05', '2027-01-12', '2027-01-21', '2027-01-28'], $this->dates());

        // It has history now, so it can only be deactivated.
        $this->deleteJson("/api/manager/classes/$classId")->assertStatus(422);
        $this->putJson("/api/manager/classes/$classId", $this->classData(['weekday' => 4, 'active' => false]))->assertOk();
        $this->assertSame(['2027-01-05', '2027-01-12'], $this->dates());
    }

    public function test_a_room_cannot_hold_two_overlapping_classes(): void
    {
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();

        $this->postJson('/api/manager/classes', $this->classData(['starts_at' => '20:30']))
            ->assertJsonValidationErrors('room_id');

        // Back to back is fine, and so is another room at the same time.
        $this->postJson('/api/manager/classes', $this->classData(['starts_at' => '20:45']))->assertCreated();
        $other = Room::query()->create(['name' => 'Small room']);
        $this->postJson('/api/manager/classes', $this->classData(['room_id' => $other->id]))->assertCreated();
    }

    public function test_level_must_belong_to_the_discipline(): void
    {
        $balboa = Discipline::query()->create(['name' => 'Balboa', 'partnered' => true]);

        $this->postJson('/api/manager/classes', $this->classData(['discipline_id' => $balboa->id]))
            ->assertJsonValidationErrors('level_id');
    }

    public function test_changing_the_time_zone_moves_future_sessions(): void
    {
        $this->term('2027-01-04', '2027-01-31');
        $this->postJson('/api/manager/classes', $this->classData())->assertCreated();

        $this->putJson('/api/manager/settings', ['school_name' => 'Swing', 'timezone' => 'Europe/London', 'locale' => 'en'])->assertOk();

        $this->assertSame('19:30', ClassSession::query()->where('date', '2027-01-12')->firstOrFail()->starts_at->format('H:i'));
    }

    public function test_shortening_a_term_removes_sessions_outside_it(): void
    {
        $term = $this->term('2027-01-04', '2027-01-31');
        $this->postJson('/api/manager/classes', $this->classData());

        $this->putJson("/api/manager/terms/{$term['id']}", [
            'name' => 'Winter', 'starts_on' => '2027-01-04', 'ends_on' => '2027-01-15', 'period' => 'monthly',
        ])->assertOk()->assertJsonPath('sessions_count', 2);
    }

    public function test_session_range_is_limited(): void
    {
        $this->getJson('/api/manager/sessions?from=2027-01-01&to=2027-06-01')->assertStatus(422);
    }

    public function test_changes_to_the_timetable_wait_for_each_other(): void
    {
        $asked = [];
        DB::listen(function ($query) use (&$asked) {
            $asked[] = $query->sql;
        });
        $level = TimetableLock::change(fn () => DB::transactionLevel());

        $this->assertGreaterThan(DB::transactionLevel(), $level);
        // Before anything else, the school's own row, held until the change is saved.
        $this->assertMatchesRegularExpression('/^select \* from ["`]settings["`]/', $asked[0]);
        // SQLite has no locks of rows: there, one change at a time is all it does.
        if (DB::getDriverName() !== 'sqlite') {
            $this->assertStringContainsString('for update', $asked[0]);
        }
    }

    public function test_the_same_holiday_is_added_once(): void
    {
        $holiday = ['name' => 'Fair', 'starts_on' => '2027-01-12', 'ends_on' => '2027-01-13'];
        $id = $this->postJson('/api/manager/holidays', $holiday)->assertCreated()->json('id');
        $this->postJson('/api/manager/holidays', $holiday)->assertUnprocessable()
            ->assertJsonPath('errors.starts_on.0', 'There is already a holiday on exactly these dates: Fair.');
        // Its own name can change.
        $this->putJson("/api/manager/holidays/{$id}", ['name' => 'Town fair'] + $holiday)->assertOk();
    }

    public function test_a_holiday_lasts_a_year_at_most(): void
    {
        $wrong = ['name' => 'Summer', 'starts_on' => '2027-08-01', 'ends_on' => '2062-08-31'];
        $this->postJson('/api/manager/holidays', $wrong)
            ->assertJsonValidationErrors(['ends_on' => 'A holiday can last a year at most. Check the year of the last day.']);
        $this->getJson('/api/manager/holidays/preview?starts_on=2027-08-01&ends_on=2062-08-31')->assertJsonValidationErrors('ends_on');
        $this->postJson('/api/manager/holidays', ['ends_on' => '2028-07-31'] + $wrong)->assertCreated();
    }
}
