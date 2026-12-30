<?php

namespace Tests\Feature;

use App\Models\Absence;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\RemovedDate;
use App\Models\TeacherAbsence;
use App\Models\User;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;

/**
 * A term shortened by mistake and put right, or a class moved and moved back:
 * the dates that come back are as they were, not ordinary classes nobody expects.
 */
class TermPutBackTest extends SmallSchoolTestCase
{
    private User $lucy;

    protected function setUp(): void
    {
        parent::setUp();
        $this->lucy = User::factory()->teacher()->create(['name' => 'Lucy']);
        $this->lindy->teachers()->attach($this->lucy);
        $this->enrol($this->ana, 'follower');
        $this->actingAs($this->manager)->patchJson('/api/manager/sessions/'.$this->sessionOn('2027-02-02')->id, ['status' => 'cancelled'])->assertOk();
        TeacherAbsence::query()->create(['class_session_id' => $this->sessionOn('2027-02-09')->id, 'user_id' => $this->lucy->id, 'note' => 'At the dentist']);
        Absence::query()->create(['class_session_id' => $this->sessionOn('2027-02-09')->id, 'user_id' => $this->ana->id, 'noticed_at' => CarbonImmutable::now(), 'late' => false]);
    }

    private function endOn(string $day): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}", [
            'name' => 'Winter', 'starts_on' => '2027-01-04', 'ends_on' => $day, 'period' => 'monthly', 'confirm' => true,
        ])->assertOk();
    }

    private function moveTo(int $weekday): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", ['weekday' => $weekday, 'confirm' => true]
            + $this->lindy->only(['discipline_id', 'level_id', 'room_id', 'starts_at', 'duration_minutes']))->assertOk();
    }

    public function test_a_term_shortened_and_put_right_has_its_cancelled_class_and_its_notices_again(): void
    {
        $this->endOn('2027-01-31');
        $this->assertSame(0, Absence::query()->count() + TeacherAbsence::query()->count());

        $this->endOn('2027-02-28');
        $off = $this->sessionOn('2027-02-02');
        $this->assertSame(['cancelled', 'manual'], [$off->status->value, $off->cancel_reason?->value]);
        $day = $this->sessionOn('2027-02-09');
        $this->assertSame('scheduled', $day->status->value);
        $this->assertSame('At the dentist', TeacherAbsence::query()->where('class_session_id', $day->id)->where('user_id', $this->lucy->id)->sole()->note);
        $this->assertSame($this->ana->id, Absence::query()->where('class_session_id', $day->id)->sole()->user_id);
        $this->assertSame('scheduled', $this->sessionOn('2027-02-16')->status->value);
        // Used once: what happens to those dates from now on is theirs.
        $this->assertSame(0, RemovedDate::query()->count());
    }

    public function test_a_holiday_added_meanwhile_does_not_bring_the_cancelled_class_back_when_it_goes(): void
    {
        $this->endOn('2027-01-31');
        $holiday = Holiday::query()->create(['name' => 'Snow', 'starts_on' => '2027-02-01', 'ends_on' => '2027-02-10']);
        $this->endOn('2027-02-28');
        $this->assertSame('holiday', $this->sessionOn('2027-02-09')->cancel_reason?->value);
        $this->actingAs($this->manager)->deleteJson("/api/manager/holidays/{$holiday->id}")->assertSuccessful();
        $this->assertSame(['cancelled', 'scheduled'], [$this->sessionOn('2027-02-02')->status->value, $this->sessionOn('2027-02-09')->status->value]);
    }

    public function test_a_class_moved_to_another_day_and_back_does_the_same_but_for_the_students_notices(): void
    {
        $this->moveTo(5);
        $this->moveTo(2);
        $this->assertSame('cancelled', $this->sessionOn('2027-02-02')->status->value);
        $this->assertSame(1, TeacherAbsence::query()->where('class_session_id', $this->sessionOn('2027-02-09')->id)->count());
        // The question before moving it said that theirs would no longer count.
        $this->assertSame(0, Absence::query()->count());
    }

    public function test_what_was_kept_goes_once_its_day_is_past(): void
    {
        $this->endOn('2027-01-31');
        $this->assertSame(2, RemovedDate::query()->count());
        CarbonImmutable::setTestNow('2027-02-05 10:00:00');
        $this->endOn('2027-01-30');
        $this->assertSame(['2027-02-09'], RemovedDate::query()->get()->map(fn (RemovedDate $r) => $r->date->toDateString())->all());
    }

    public function test_a_date_someone_else_was_going_to_teach_is_to_be_sorted_out_again(): void
    {
        $day = $this->sessionOn('2027-02-09');
        $day->ownTeachers()->attach(User::factory()->teacher()->create(['name' => 'Zoe']));
        TeacherAbsence::query()->update(['handled_at' => CarbonImmutable::now()]);
        $this->endOn('2027-01-31');
        $this->endOn('2027-02-28');
        $this->assertNull(TeacherAbsence::query()->sole()->handled_at);
    }

    public function test_one_sorted_out_in_another_way_stays_so(): void
    {
        TeacherAbsence::query()->update(['handled_at' => CarbonImmutable::now()]);
        $this->endOn('2027-01-31');
        $this->endOn('2027-02-28');
        $this->assertNotNull(TeacherAbsence::query()->sole()->handled_at);
    }

    public function test_the_notice_of_a_student_who_has_left_meanwhile_does_not_come_back(): void
    {
        $this->endOn('2027-01-31');
        Enrolment::query()->update(['ends_on' => '2027-01-20']);
        $this->endOn('2027-02-28');
        $this->assertSame(0, Absence::query()->count());
    }
}
