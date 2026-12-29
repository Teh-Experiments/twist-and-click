<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Http\Controllers\Auth\TwoFactorLoginController;
use App\Models\Event;
use App\Models\PartnerRequest;
use App\Models\SessionRecap;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Recaps\RecapUploads;
use App\Support\Security\Totp;
use App\Support\Security\TwoFactor;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use PHPUnit\Framework\Attributes\DataProvider;

/** What the API says no to. The school, and today, are those of CouplesTestCase. */
class RefusalsTest extends CouplesTestCase
{
    /** @return array<string, mixed> Lindy hop as the class form sends it */
    private function form(array $with = []): array
    {
        return $with + [
            'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id, 'room_id' => $this->lindy->room_id,
            'weekday' => 5, 'starts_at' => '19:00', 'duration_minutes' => 60,
        ];
    }

    public function test_a_weekly_class_can_end_at_midnight_but_not_after_it(): void
    {
        $this->actingAs($this->manager);
        $this->postJson('/api/manager/classes', $this->form(['starts_at' => '23:00', 'duration_minutes' => 75]))
            ->assertUnprocessable()->assertJsonValidationErrors('duration_minutes');
        $this->postJson('/api/manager/classes', $this->form(['starts_at' => '23:00']))->assertCreated();
    }

    public function test_one_date_can_end_at_midnight_but_not_after_it(): void
    {
        $url = '/api/manager/sessions/'.$this->sessionOn('2027-01-12')->id.'/times';
        $times = ['starts_at' => '23:00', 'room_id' => $this->lindy->room_id, 'notify' => false];
        $this->actingAs($this->manager);
        $this->putJson($url, $times + ['duration_minutes' => 75])->assertUnprocessable()->assertJsonValidationErrors('duration_minutes');
        $this->putJson($url, $times + ['duration_minutes' => 60])->assertOk()->assertJsonPath('data.end', '00:00');
    }

    public function test_a_date_that_was_held_keeps_its_time(): void
    {
        $this->actingAs($this->manager)->putJson('/api/manager/sessions/'.$this->sessionOn('2027-01-05')->id.'/times', [
            'starts_at' => '20:00', 'duration_minutes' => 60, 'room_id' => $this->lindy->room_id, 'notify' => false,
        ])->assertUnprocessable()->assertJsonPath('message', __('school.date_started'));
    }

    /** @return array<string, array{string, string}> */
    public static function people(): array
    {
        return ['manager' => ['manager', 'managers'], 'teacher' => ['teacher', 'teachers'], 'student' => ['student', 'students']];
    }

    #[DataProvider('people')]
    public function test_someone_inactive_is_not_invited(string $role, string $path): void
    {
        $person = User::factory()->create(['role' => $role, 'active' => false]);
        $this->actingAs($this->manager)->postJson("/api/manager/$path/$person->id/invite")
            ->assertUnprocessable()->assertJsonPath('message', __('students.inactive'));
    }

    #[DataProvider('people')]
    public function test_an_invitation_that_could_not_be_sent_says_so(string $role, string $path): void
    {
        $person = User::factory()->create(['role' => $role, 'remember_token' => null]);
        // Nothing listens there: refused at once.
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);
        $this->actingAs($this->manager)->postJson("/api/manager/$path/$person->id/invite")->assertStatus(503);
        // They are still listed as not invited, with the button to try again.
        $listed = collect($this->getJson("/api/manager/$path")->assertOk()->json('data'))->firstWhere('id', $person->id);
        $this->assertTrue($listed['never_invited']);
        $this->assertFalse($listed['invitation_pending']);
    }

    public function test_pages_about_a_student_are_not_found_for_anyone_else(): void
    {
        $id = $this->manager->id;
        $this->actingAs($this->manager);
        $this->getJson("/api/manager/students/$id/absences")->assertNotFound();
        $this->postJson("/api/manager/students/$id/recoveries", ['used_on' => '2027-01-11'])->assertNotFound();
        $this->putJson("/api/manager/students/$id/reached-out", ['done' => true])->assertNotFound();
    }

    public function test_a_draft_and_its_poster_are_only_for_managers(): void
    {
        $event = Event::query()->create(['name' => 'Social', 'kind' => 'social', 'state' => 'draft']);
        $event->poster()->create(['image' => 'data:image/png;base64,'.base64_encode('png'), 'fingerprint' => 'abc']);
        $this->actingAs($this->ana)->getJson("/api/events/$event->id")->assertNotFound();
        $this->get("/api/events/$event->id/poster")->assertNotFound();
        $this->actingAs($this->manager)->get("/api/events/$event->id/poster")->assertOk();

        $event->poster()->delete();
        $this->get("/api/events/$event->id/poster")->assertNotFound();
    }

    public function test_a_recap_without_a_picture_has_none_to_send(): void
    {
        $recap = $this->recap();
        $this->actingAs($this->manager)->get("/api/recaps/$recap->id/poster")->assertNotFound();
    }

    public function test_a_piece_of_a_video_has_a_largest_size(): void
    {
        $recap = $this->recap(['state' => 'uploading', 'published_at' => null, 'size' => RecapUploads::MAX_PIECE * 3]);
        $this->actingAs($this->manager)->call('PUT', "/api/recaps/$recap->id/pieces?at=0",
            server: ['CONTENT_TYPE' => 'application/octet-stream'], content: str_repeat('x', RecapUploads::MAX_PIECE + 1))
            ->assertStatus(413);
    }

    public function test_a_spot_already_given_back_is_not_given_back_twice(): void
    {
        $claim = SpotClaim::query()->create([
            'class_session_id' => $this->sessionOn('2027-01-12')->id, 'user_id' => $this->ana->id, 'role' => 'leader', 'claimed_at' => now(),
        ]);
        $this->actingAs($this->manager)->deleteJson("/api/manager/spots/$claim->id")->assertSuccessful();
        $this->deleteJson("/api/manager/spots/$claim->id")->assertNotFound();
    }

    public function test_a_school_without_terms_has_no_statistics_and_no_goals(): void
    {
        Term::query()->delete();
        $this->actingAs($this->manager);
        $this->getJson('/api/manager/stats')->assertNotFound();
        $this->getJson('/api/manager/stats/classes/'.$this->lindy->id)->assertNotFound();
        $this->actingAs($this->ana)->putJson('/api/student/goal', ['classes' => 5, 'term_id' => 1])
            ->assertUnprocessable()->assertJsonPath('message', __('students.no_term'));
    }

    public function test_a_teacher_marks_nothing_on_a_cancelled_date(): void
    {
        $teacher = User::factory()->teacher()->create();
        $this->lindy->teachers()->attach($teacher);
        $this->enrol($this->ana, 'follower');
        $past = $this->sessionOn('2027-01-05');
        $next = $this->sessionOn('2027-01-12');
        foreach ([$past, $next] as $session) {
            $session->update(['status' => SessionStatus::Cancelled]);
        }
        $this->actingAs($teacher);
        $this->postJson("/api/teacher/sessions/$past->id/no-shows", ['user_id' => $this->ana->id])
            ->assertUnprocessable()->assertJsonPath('message', __('absences.cancelled'));
        $this->postJson("/api/teacher/sessions/$next->id/away")
            ->assertUnprocessable()->assertJsonPath('message', __('absences.cancelled'));
    }

    public function test_a_spot_is_taken_only_once_spots_are_open(): void
    {
        // The notice deadline for tomorrow's class is still to come.
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->eva, 'follower', $this->balboa);
        $this->actingAs($this->eva)->postJson('/api/student/sessions/'.$this->sessionOn('2027-01-12')->id.'/spot')
            ->assertUnprocessable()->assertJsonPath('message', __('spots.none_open'));
    }

    public function test_partners_are_only_for_partner_classes_and_people_in_them(): void
    {
        $this->enrol($this->ana, null, $this->solo);
        $this->actingAs($this->ana)->postJson('/api/student/partner-requests', [
            'dance_class_id' => $this->solo->id, 'term_id' => $this->term->id, 'email' => 'ben@example.com',
        ])->assertUnprocessable()->assertJsonPath('message', __('couples.not_partnered'));

        // Ana left the class after asking: there is nobody to link Ben to.
        $request = PartnerRequest::query()->create([
            'user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'partner_email' => 'ben@example.com',
        ]);
        $this->actingAs($this->manager)->postJson("/api/manager/partner-requests/$request->id/approve")
            ->assertUnprocessable()->assertJsonPath('message', __('couples.not_in_class', ['name' => 'Ana']));
    }

    public function test_the_code_of_a_two_step_login_is_asked_for_only_a_while(): void
    {
        $code = $this->passwordAccepted();
        $this->travel(6)->minutes();
        $this->postJson('/api/auth/two-factor', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', __('auth.two_factor_expired'));
    }

    public function test_someone_switched_off_halfway_through_a_two_step_login_stays_out(): void
    {
        $code = $this->passwordAccepted();
        $this->ana->update(['active' => false]);
        $this->postJson('/api/auth/two-factor', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', __('auth.two_factor_expired'));
        $this->assertGuest();
    }

    public function test_a_second_step_reset_by_a_manager_meanwhile_sends_them_back_to_the_password(): void
    {
        $code = $this->passwordAccepted();
        app(TwoFactor::class)->disable($this->ana->refresh());
        $this->postJson('/api/auth/two-factor', ['code' => $code])
            ->assertUnprocessable()->assertJsonPath('errors.code.0', __('auth.two_factor_expired'));
        $this->assertGuest();
        // Nothing is left waiting for a code.
        $this->assertNull(session(TwoFactorLoginController::PENDING));
    }

    public function test_a_calendar_link_stops_working_with_its_account(): void
    {
        $this->ana->forceFill(['calendar_token' => hash('sha256', $token = Str::random(40))])->save();
        $this->get("/api/calendar/$token.ics")->assertOk();
        $this->ana->update(['active' => false]);
        $this->get("/api/calendar/$token.ics")->assertNotFound();
    }

    /** Logs in as Ana up to the second step, and returns a code that would be right now. */
    private function passwordAccepted(): string
    {
        $secret = (new Totp)->secret();
        $this->ana->forceFill(['two_factor_secret' => $secret, 'two_factor_confirmed_at' => now()])->save();
        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertOk()->assertJsonPath('two_factor', true);

        return (new Totp)->at($secret, intdiv(now()->getTimestamp(), 30));
    }

    /** @param  array<string, mixed>  $with */
    private function recap(array $with = []): SessionRecap
    {
        return SessionRecap::query()->create($with + [
            'class_session_id' => $this->sessionOn('2027-01-05')->id, 'user_id' => $this->manager->id,
            'file' => Str::random(20).'.mp4', 'size' => 100, 'state' => 'ready', 'published_at' => now(),
        ]);
    }

    /** @return array<string, array{string, string, array<string, string>}> */
    public static function whoeverHasAnEmail(): array
    {
        return [
            'a new student' => ['post', '/api/manager/students', []],
            'a new teacher' => ['post', '/api/manager/teachers', ['teacher_scope' => 'all']],
            'a new manager' => ['post', '/api/manager/managers', ['current_password' => 'password']],
            'their own' => ['put', '/api/profile', ['current_password' => 'password']],
        ];
    }

    /** @param  array<string, string>  $more */
    #[DataProvider('whoeverHasAnEmail')]
    public function test_an_email_needs_a_whole_domain(string $method, string $url, array $more): void
    {
        Notification::fake();
        Mail::fake();
        $this->actingAs(User::factory()->manager()->create());
        foreach (['ana@gmailcom', 'ana@gmail.', 'ana@b', 'ana@gmail.c'] as $email) {
            $this->json($method, $url, ['name' => 'Ana', 'email' => $email] + $more)
                ->assertUnprocessable()->assertJsonValidationErrors(['email']);
        }
        $this->assertTrue($this->json($method, $url, ['name' => 'Ana', 'email' => 'ana@mail.example.co.uk'] + $more)->isSuccessful());
    }

    public function test_someone_saved_with_half_a_domain_can_still_be_changed(): void
    {
        $student = User::factory()->create(['email' => 'ana@gmailcom']);
        $this->actingAs(User::factory()->manager()->create())
            ->putJson("/api/manager/students/{$student->id}", ['name' => 'Ana', 'email' => 'Ana@gmailcom', 'active' => false])->assertOk();
        $this->putJson("/api/manager/students/{$student->id}", ['name' => 'Ana', 'email' => 'ana@hotmailcom'])
            ->assertJsonValidationErrors(['email']);
    }
}
