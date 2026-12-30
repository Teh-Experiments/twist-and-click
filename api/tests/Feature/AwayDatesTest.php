<?php

namespace Tests\Feature;

use App\Mail\PartnerNews;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Setting;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Tests\Support\SmallSchoolTestCase;

/** "I'll be away": a student's notices for several classes at once. Today is Monday 11 January. */
class AwayDatesTest extends SmallSchoolTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->enrol($this->ana, 'follower', $this->balboa);
    }

    /** @return list<int> */
    private function lindyOn(string ...$dates): array
    {
        return array_map(fn (string $d) => $this->sessionOn($d)->id, $dates);
    }

    public function test_one_notice_per_class_and_one_email_per_partner(): void
    {
        $this->link($this->ana, $this->ben);
        $ids = [...$this->lindyOn('2027-01-12', '2027-01-19', '2027-01-26'), $this->sessionOn('2027-01-14', $this->balboa)->id];

        $this->actingAs($this->ana)->postJson('/api/student/absences', ['session_ids' => $ids])->assertCreated()
            ->assertJsonCount(4, 'data')->assertJsonPath('late', 0)
            ->assertJsonPath('data.0.session.date', '2027-01-12');
        $this->assertSame(4, Absence::query()->where('user_id', $this->ana->id)->whereNull('recorded_by')->count());

        $this->assertSame(['Ben: Ana can\'t come on several days: Lindy hop Beginners'], $this->mails());
        $html = Mail::sent(PartnerNews::class)->last()->render();
        $this->assertStringContainsString('12 January, 19 January and 26 January', $html);
    }

    public function test_one_date_reads_like_any_other_notice_and_a_partner_away_is_not_told(): void
    {
        $this->link($this->ana, $this->ben);
        $this->actingAs($this->ben)->postJson('/api/student/absences', ['session_ids' => $this->lindyOn('2027-01-19')])->assertCreated();
        $this->assertStringStartsWith('Ana: Ben can\'t come: Lindy hop Beginners on ', $this->mails()[0]);
        // Ben is not coming on the 19th anyway: he only hears of the 26th.
        $this->actingAs($this->ana)->postJson('/api/student/absences', ['session_ids' => $this->lindyOn('2027-01-19', '2027-01-26')])->assertCreated();
        $this->assertCount(2, $this->mails());
        $this->assertStringContainsString('26 January', $this->mails()[1]);
    }

    public function test_all_or_none(): void
    {
        // Over the school's limit.
        Setting::current()->update(['max_absences_per_term' => 2]);
        $this->actingAs($this->ana)->postJson('/api/student/absences', ['session_ids' => $this->lindyOn('2027-01-12', '2027-01-19', '2027-01-26')])->assertUnprocessable();
        $this->assertSame(0, Absence::query()->count());
        // A class of someone else's.
        $this->postJson('/api/student/absences', ['session_ids' => [...$this->lindyOn('2027-01-12'), $this->sessionOn('2027-01-13', $this->solo)->id]])->assertUnprocessable();
        $this->assertSame(0, Absence::query()->count());
        $this->postJson('/api/student/absences', ['session_ids' => []])->assertJsonValidationErrorFor('session_ids');
    }

    public function test_dates_that_changed_since_the_list_was_loaded_are_said_in_words(): void
    {
        $said = 'The school has changed one of these classes in the meantime. Check the list and send it again.';
        $ids = $this->lindyOn('2027-01-19', '2027-01-26');
        $this->sessionOn('2027-01-26')->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->actingAs($this->ana)->postJson('/api/student/absences', ['session_ids' => $ids])->assertStatus(422)->assertJsonPath('message', $said);
        // Moved to another weekday: the date is gone.
        $this->sessionOn('2027-01-26')->delete();
        $this->postJson('/api/student/absences', ['session_ids' => $ids])->assertStatus(422)->assertJsonPath('message', $said);
        $this->assertSame(0, Absence::query()->count());
    }

    public function test_a_class_that_began_since_the_list_was_loaded_is_not_blamed_on_the_school(): void
    {
        $ids = $this->lindyOn('2027-01-19', '2027-01-26');
        CarbonImmutable::setTestNow(ClassSession::query()->findOrFail($ids[0])->starts_at->addMinutes(5));
        $this->actingAs($this->ana)->postJson('/api/student/absences', ['session_ids' => $ids])
            ->assertStatus(422)->assertJsonPath('message', __('absences.some_started'));
        $this->assertDatabaseCount('absences', 0);
    }

    public function test_notices_for_a_class_they_have_left_are_not_listed(): void
    {
        $this->actingAs($this->ana)->postJson('/api/student/absences', ['session_ids' => $this->lindyOn('2027-01-12', '2027-01-26')])->assertCreated();
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        Enrolment::query()->where('user_id', $this->ana->id)->where('dance_class_id', $this->lindy->id)->update(['ends_on' => '2027-01-17']);
        $this->assertSame(['2027-01-12'], array_column(array_column($this->getJson('/api/student/absences')->assertOk()->json('data'), 'session'), 'date'));
    }
}
