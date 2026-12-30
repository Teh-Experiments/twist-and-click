<?php

namespace Tests\Feature;

use App\Mail\PartnerNews;
use App\Mail\TeacherCannotTeach;
use App\Models\AuditEvent;
use App\Models\BoardInterest;
use App\Models\BoardPost;
use App\Models\Enrolment;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\PartnerRequest;
use App\Models\PushDevice;
use App\Models\PushMessage;
use App\Models\RemovedDate;
use App\Models\RemovedDateNotice;
use App\Models\SchoolBadge;
use App\Models\SessionVisitor;
use App\Models\Setting;
use App\Models\StudentPause;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Support\Mail\Outbox;
use App\Support\Privacy\FormerStudents;
use App\Support\Privacy\NameInEmails;
use App\Support\Push\GoesToPhones;
use App\Support\Push\Notices;
use App\Support\Security\Audit;
use App\Support\System\DatabaseBackup;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Mail;
use Tests\Support\FakePushService;
use Tests\Support\SomeoneElseFirst;

/**
 * Deleting a person's data for good. Ana left the school and asks for it:
 * the classes she took still count, and nothing says they were hers.
 */
class PersonalDataTest extends CouplesTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        Mail::fake();
        $this->enrol($this->ana, 'follower');
        $this->ana->update(['phone' => '600 111 222', 'active' => false]);
        $this->actingAs($this->manager);
    }

    private function deleteData(User $person, string $password = 'password')
    {
        return $this->deleteJson("/api/manager/users/{$person->id}/personal-data", ['current_password' => $password]);
    }

    public function test_nothing_says_who_she_was_and_her_classes_still_count(): void
    {
        StudentPause::query()->create(['user_id' => $this->ana->id, 'starts_on' => '2027-01-05', 'reason' => 'Broken ankle']);
        PartnerRequest::query()->create(['user_id' => $this->ben->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'partner_email' => 'ana@example.com']);
        WaitlistEntry::query()->create(['user_id' => $this->ana->id, 'dance_class_id' => $this->balboa->id, 'role' => 'follower']);
        // What she had said about a class of a term that was shortened since.
        RemovedDate::query()->create(['dance_class_id' => $this->lindy->id, 'date' => '2027-02-02'])->notices()->create(['user_id' => $this->ana->id, 'teaches' => false, 'noticed_at' => now()]);
        // On the board, her post with who is interested, and her interest in another one.
        foreach ([[$this->ana, $this->ben], [$this->ben, $this->ana]] as [$posted, $interested]) {
            BoardPost::query()->create(['user_id' => $posted->id, 'kind' => 'practice', 'discipline_id' => $this->lindy->discipline_id, 'until' => '2027-02-01'])
                ->interests()->create(['user_id' => $interested->id, 'status' => 'accepted']);
        }
        $this->ana->sendPasswordResetNotification('a-link');
        PushDevice::query()->create(['user_id' => $this->ana->id, 'endpoint' => 'https://fcm.googleapis.com/x', 'endpoint_hash' => 'x', 'public_key' => 'x', 'auth_token' => 'x', 'name' => 'Chrome · Android']);
        Notice::query()->create(['user_id' => $this->ana->id, 'group' => 'classes', 'title' => 'x', 'body' => 'x', 'path' => '', 'available_at' => now()]);
        PushMessage::query()->create(['user_id' => $this->ana->id, 'kind' => 'open_spot', 'payload' => 'x', 'available_at' => now()->addHour()]);
        $this->ana->forceFill(['notice_choices' => ['spots' => ['push' => true, 'email' => true]]])->save();
        $this->ana->forceFill(['created_at' => '2027-01-08 10:00:00'])->save();
        $this->ana->enrolments()->firstOrFail()->danceClass->sessions()->orderBy('starts_at')->firstOrFail()->visitors()->create(['name' => 'Ana', 'role' => 'follower', 'note' => 'Trying a class']);
        Audit::record('login', $this->ana);
        Audit::record('teacher_added', detail: 'Ana');

        $this->deleteData($this->ana)->assertNoContent();

        $ana = $this->ana->refresh();
        $this->assertSame(['Deleted person', "deleted-{$ana->id}@deleted.invalid", null], [$ana->name, $ana->email, $ana->phone]);
        $this->assertNotNull($ana->erased_at);
        $this->assertNull(StudentPause::query()->sole()->reason);
        $this->assertSame(['Deleted person', null], array_values(SessionVisitor::query()->sole()->only(['name', 'note'])));
        $this->assertSame(0, PartnerRequest::query()->count());
        $this->assertSame([0, 0], [WaitlistEntry::query()->count(), RemovedDateNotice::query()->count()]);
        $this->assertSame([[$this->ben->id], 0], [BoardPost::query()->pluck('user_id')->all(), BoardInterest::query()->count()]);
        $this->assertSame(0, OutboxMessage::query()->where('user_id', $ana->id)->count());
        $this->assertSame([0, 0, 0, null], [PushDevice::query()->count(), PushMessage::query()->count(), Notice::query()->count(), $ana->notice_choices]);
        $this->assertSame([null, null], AuditEvent::query()->where('action', 'login')->get(['user_name', 'ip'])->map->only(['user_name', 'ip'])->flatten()->all());
        $this->assertNull(AuditEvent::query()->where('action', 'teacher_added')->value('detail'));
        // The log says that it was done, and to whom only as "a student".
        $this->assertSame('student', AuditEvent::query()->where('action', 'personal_data_deleted')->value('detail'));
        $this->assertSame(1, Enrolment::query()->where('user_id', $ana->id)->count());

        // In the statistics she has no page to go to.
        $this->assertContains(true, array_column($this->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->term->id}")->assertOk()->json('students'), 'deleted'));

        // She is nobody to look up, change or invite; her old address is free for a new account.
        $this->getJson('/api/manager/students')->assertOk()->assertJsonMissing(['id' => $ana->id]);
        $this->getJson("/api/manager/students/{$ana->id}")->assertNotFound();
        $this->putJson("/api/manager/students/{$ana->id}", ['active' => true])->assertNotFound();
        $this->deleteData($ana)->assertNotFound();
        $this->postJson('/api/manager/students', ['name' => 'Ana', 'email' => 'ana@example.com', 'invite' => false])->assertCreated();
    }

    public function test_a_visitor_with_her_name_since_she_has_an_account_is_somebody_else(): void
    {
        $this->ana->forceFill(['created_at' => '2027-01-08 10:00:00'])->save();
        $dates = $this->lindy->sessions()->orderBy('starts_at')->get();
        [$before, $after] = [$dates->first(fn ($s) => $s->starts_at < $this->ana->created_at), $dates->last()];
        foreach ([$before, $after] as $session) {
            $session->visitors()->create(['name' => 'Ana', 'role' => 'follower', 'note' => 'From Lisbon']);
        }

        $this->deleteData($this->ana)->assertNoContent();

        $left = SessionVisitor::query()->orderBy('id')->get()->map->only(['name', 'note'])->all();
        $this->assertSame([['name' => 'Deleted person', 'note' => null], ['name' => 'Ana', 'note' => 'From Lisbon']], $left);
    }

    public function test_a_visit_is_hers_whatever_the_spaces_in_her_name(): void
    {
        $this->ana->forceFill(['name' => 'Ana  Paz', 'created_at' => '2027-02-08 10:00:00'])->save();
        $this->lindy->sessions()->orderBy('starts_at')->firstOrFail()->visitors()->create(['name' => 'Ana Paz', 'role' => 'follower']);

        $this->deleteData($this->ana)->assertNoContent();

        $this->assertSame('Deleted person', SessionVisitor::query()->sole()->name);
    }

    public function test_she_is_called_so_in_the_language_of_whoever_reads(): void
    {
        $session = $this->lindy->sessions()->orderBy('starts_at')->firstOrFail();
        $session->visitors()->create(['name' => 'Ana', 'role' => 'follower']);
        $this->ana->forceFill(['created_at' => '2027-02-08 10:00:00'])->save();
        $this->deleteData($this->ana)->assertNoContent();
        // Deleted while the school wrote in English, and the school has changed since.
        Setting::current()->update(['locale' => 'fr']);

        foreach (['es' => 'Persona eliminada', 'en' => 'Deleted person', 'de' => 'Gelöschte Person', 'fr' => 'Personne supprimée'] as $language => $words) {
            $page = $this->withHeader('Accept-Language', $language)->getJson("/api/manager/sessions/{$session->id}")->assertOk();
            $this->assertSame([$words, $words], [
                collect($page->json('data.students'))->firstWhere('user_id', $this->ana->id)['name'],
                $page->json('data.visitors.0.name'),
            ]);
        }
        $this->assertSame('Deleted person', DB::table('users')->where('id', $this->ana->id)->value('name'));
        $this->assertSame('Ben', $this->ben->refresh()->name);
    }

    public function test_the_emails_to_others_no_longer_name_her(): void
    {
        $outbox = app(Outbox::class);
        $news = fn (string $name) => new PartnerNews('paused', $name, $this->lindy, awayFrom: '2027-01-12', awayUntil: '2027-01-26');
        $outbox->add($this->ben, $news('Ana'), 'partner');
        $outbox->add($this->ben, $news('Mariana'), 'partner');
        $outbox->add($this->ben, $news('Ana Gil'), 'partner');
        $outbox->send();
        // One that has not left yet would still say it.
        $outbox->add($this->ben, $news('Ana'), 'partner', availableAt: now()->addHour());

        $this->deleteData($this->ana)->assertNoContent();

        $this->assertSame(
            ['Deleted person will be away for a while', 'Mariana will be away for a while', 'Ana Gil will be away for a while'],
            OutboxMessage::query()->orderBy('id')->pluck('subject')->all(),
        );
    }

    public function test_what_others_were_told_no_longer_names_her(): void
    {
        $phones = FakePushService::start();
        $phones->phoneOf($this->ben);
        $news = fn (string $name) => new PartnerNews('paused', $name, $this->lindy, awayFrom: '2027-01-12', awayUntil: '2027-01-26');
        $tell = fn (string $name, ?CarbonInterface $at = null) => app(Notices::class)->tell($this->ben, $news($name), availableAt: $at);
        $tell('Ana');
        $tell('Mariana');
        // One that waits would still say it.
        $tell('Ana', now()->addMinutes(10));

        $this->deleteData($this->ana)->assertNoContent();

        $told = Notice::query()->orderBy('id')->pluck('body');
        $this->assertCount(2, $told);
        $this->assertStringStartsWith("Deleted person won't be in", $told[0]);
        $this->assertStringStartsWith("Mariana won't be in", $told[1]);
        // The ones that had not left when she was deleted never do.
        $this->assertCount(1, $phones->shown());
        $this->assertStringStartsWith('Mariana', $phones->shown()[0]['body']);
    }

    public function test_nothing_new_is_written_about_her_from_an_old_page(): void
    {
        $pause = StudentPause::query()->create(['user_id' => $this->ana->id, 'starts_on' => '2027-01-05', 'ends_on' => '2027-01-06']);
        $tina = User::factory()->teacher()->inactive()->create(['name' => 'Tina']);
        $this->deleteData($this->ana)->assertNoContent();
        $this->deleteData($tina)->assertNoContent();

        $this->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-02-01', 'reason' => 'Back pain'])->assertNotFound();
        $this->putJson("/api/manager/pauses/{$pause->id}", ['starts_on' => '2027-01-05', 'reason' => 'Back pain'])->assertNotFound();
        $this->postJson("/api/manager/students/{$this->ana->id}/recoveries", ['used_on' => '2027-01-11', 'note' => 'Came with Ben'])->assertNotFound();
        $badge = SchoolBadge::query()->create(['name' => 'Star', 'icon' => SchoolBadge::ICONS[0], 'tone' => SchoolBadge::TONES[0]]);
        $this->postJson("/api/manager/badges/{$badge->id}/awards", ['student_ids' => [$this->ana->id], 'note' => 'For Ana'])->assertCreated()->assertJsonPath('awarded', 0);
        $this->putJson("/api/manager/classes/{$this->lindy->id}", ['teacher_ids' => [$tina->id]])->assertJsonValidationErrors('teacher_ids.0');
        $this->putJson("/api/manager/sessions/{$this->sessionOn('2027-01-19')->id}/teachers", ['teacher_ids' => [$tina->id]])->assertJsonValidationErrors('teacher_ids.0');
    }

    public function test_a_pause_saved_at_that_very_moment_says_nothing_about_her(): void
    {
        $this->someoneElseFirst('users', fn () => User::query()->whereKey($this->ana->id)->update(['erased_at' => now()]));

        $this->postJson("/api/manager/students/{$this->ana->id}/pauses", ['starts_on' => '2027-02-01', 'reason' => 'Back pain'])->assertNotFound();
    }

    public function test_whoever_left_since_a_copy_does_not_come_back_to_their_classes_with_it(): void
    {
        config(['dance.backup_path' => sys_get_temp_dir().'/dm-'.uniqid()]);
        $tina = User::factory()->teacher()->create(['name' => 'Tina']);
        $this->ana->update(['active' => true]);
        $this->enrol($this->ben, 'leader');
        $this->enrol($this->eva, 'follower');
        $this->sessionOn('2027-01-19')->ownTeachers()->attach($tina);
        $copy = app(DatabaseBackup::class)->create('manual');
        foreach (["students/{$this->ana->id}", "students/{$this->ben->id}", "teachers/{$tina->id}"] as $who) {
            $this->putJson("/api/manager/$who", ['active' => false])->assertOk();
        }
        $this->deleteData($this->ana)->assertNoContent();

        $this->postJson("/api/manager/system/backups/{$copy}/restore", ['current_password' => 'password'])->assertOk();

        // Only Eva still comes; the others were in the class of the 5th.
        $this->assertSame([$this->eva->id], Enrolment::query()->whereNull('ends_on')->pluck('user_id')->all());
        $this->assertSame(['2027-01-10'], Enrolment::query()->where('user_id', $this->ben->id)->get()->map(fn (Enrolment $e) => $e->ends_on?->toDateString())->all());
        $this->assertFalse($this->sessionOn('2027-01-19')->hasOwnTeachers());
        File::deleteDirectory(config('dance.backup_path'));
    }

    public function test_putting_back_a_copy_from_before_does_not_bring_her_back(): void
    {
        config(['dance.backup_path' => sys_get_temp_dir().'/dm-'.uniqid()]);
        $copy = app(DatabaseBackup::class)->create('manual');
        $this->deleteData($this->ana)->assertNoContent();

        $this->postJson("/api/manager/system/backups/{$copy}/restore", ['current_password' => 'password'])->assertOk();

        $ana = $this->ana->refresh();
        $this->assertSame(['Deleted person', null, false], [$ana->name, $ana->phone, $ana->active]);
        $this->assertNotNull($ana->erased_at);
        // Ben, in the same copy, is as he was.
        $this->assertSame('Ben', $this->ben->refresh()->name);
        File::deleteDirectory(config('dance.backup_path'));
    }

    public function test_she_can_no_longer_log_in_or_ask_for_a_link(): void
    {
        $this->deleteData($this->ana)->assertNoContent();
        auth()->logout();

        $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->assertJsonValidationErrors('email');
        $this->postJson('/api/auth/login', ['email' => $this->ana->refresh()->email, 'password' => 'password'])->assertJsonValidationErrors('email');
    }

    public function test_only_for_someone_deactivated_and_with_the_managers_password(): void
    {
        $this->deleteData($this->ana, 'not-my-password')->assertJsonValidationErrors('current_password');
        $this->deleteJson("/api/manager/users/{$this->ana->id}/personal-data")->assertJsonValidationErrors('current_password');
        $this->assertSame('Ana', $this->ana->refresh()->name);

        // Eva still comes to class, and nobody deletes the account they are using.
        $this->deleteData($this->eva)->assertStatus(422)->assertJsonPath('message', __('privacy.still_active'));
        $this->deleteData($this->manager)->assertStatus(422);

        $this->actingAs($this->eva)->deleteJson("/api/manager/users/{$this->ana->id}/personal-data", ['current_password' => 'password'])->assertForbidden();
    }

    public function test_a_teacher_who_left_is_on_no_class_any_more(): void
    {
        $tina = User::factory()->teacher()->inactive()->create(['name' => 'Tina']);
        $this->lindy->teachers()->attach($tina->id);

        $this->deleteData($tina)->assertNoContent();

        $this->assertSame(0, $this->lindy->teachers()->count());
        $this->getJson('/api/manager/teachers')->assertOk()->assertJsonMissing(['id' => $tina->id]);
        $this->putJson("/api/manager/teachers/{$tina->id}", ['active' => true])->assertNotFound();
    }

    public function test_what_a_teacher_wrote_to_the_managers_goes_with_her(): void
    {
        $tina = User::factory()->teacher()->inactive()->create(['name' => 'Tina']);
        $session = $this->lindy->sessions()->orderBy('starts_at')->firstOrFail();
        app(Notices::class)->tell($this->manager, new TeacherCannotTeach($session, 'Tina', 'A knee operation on Monday', false));

        $this->deleteData($tina)->assertNoContent();

        $notice = Notice::query()->sole();
        $this->assertStringNotContainsString('Tina', $notice->title.' '.$notice->body);
        $this->assertNull($notice->note);
    }

    public function test_her_statistics_no_longer_open_by_their_address(): void
    {
        $this->deleteData($this->ana)->assertNoContent();

        $this->getJson("/api/manager/stats/students/{$this->ana->id}")->assertNotFound();
        $this->getJson("/api/manager/students/{$this->ana->id}/achievements")->assertNotFound();
        $this->getJson("/api/manager/students/{$this->ana->id}/levels")->assertNotFound();
    }

    public function test_someone_reactivated_at_that_very_moment_keeps_their_data(): void
    {
        $this->someoneElseFirst('users', fn () => User::query()->whereKey($this->ana->id)->update(['active' => true]));

        $this->deleteData($this->ana)->assertStatus(422)->assertJsonPath('message', __('privacy.still_active'));
    }

    public function test_the_school_can_have_it_done_to_students_who_left_years_ago(): void
    {
        $former = app(FormerStudents::class);
        // Off unless the school says how many years.
        $this->travel(5)->years();
        $this->assertSame(0, $former->eraseDue());

        $this->putJson('/api/manager/settings', ['erase_former_after_years' => 0])->assertJsonValidationErrors('erase_former_after_years');
        $this->putJson('/api/manager/settings', ['erase_former_after_years' => 3])->assertOk()->assertJsonPath('erase_former_after_years', 3);
        // Ben left too, but last month. Eva still comes. Tina taught here long ago: teachers are not students.
        $this->ben->update(['active' => false]);
        $tina = User::factory()->teacher()->inactive()->create(['name' => 'Tina']);
        User::query()->whereKey([$this->ana->id, $tina->id])->update(['updated_at' => now()->subYears(4)]);
        $this->ben->forceFill(['updated_at' => now()->subMonth()])->saveQuietly();

        $this->assertSame(1, $former->eraseDue());

        $this->assertNotNull($this->ana->refresh()->erased_at);
        $this->assertSame(['Ben', 'Eva', 'Tina'], User::query()->whereKey([$this->ben->id, $this->eva->id, $tina->id])->whereNull('erased_at')->orderBy('name')->pluck('name')->all());
        $this->assertSame('1', AuditEvent::query()->where('action', 'former_students_deleted')->value('detail'));
        $this->assertSame(0, $former->eraseDue());
    }

    public function test_a_class_in_a_term_that_ended_since_keeps_a_student(): void
    {
        Setting::current()->update(['erase_former_after_years' => 3]);
        $this->travel(2)->years();
        // Deactivated long ago by mistake, yet in a class of a term that ended a year ago.
        $recent = $this->makeTerm('Later', now()->subYears(2)->toDateString(), now()->subYear()->toDateString());
        $this->enrol($this->ana, 'follower', term: $recent);
        User::query()->whereKey($this->ana->id)->update(['updated_at' => now()->subYears(4)]);

        $this->assertSame(0, app(FormerStudents::class)->eraseDue());
    }

    public function test_every_notice_about_somebody_is_searched_for_their_name(): void
    {
        $mails = collect(File::files(app_path('Mail')))->map(fn ($file) => 'App\\Mail\\'.$file->getFilenameWithoutExtension())
            ->filter(fn (string $mail) => is_a($mail, GoesToPhones::class, true));
        $kinds = $mails->filter(fn (string $mail) => in_array($mail::noticeGroup(), NameInEmails::ABOUT_SOMEONE, true))
            ->map(fn (string $mail) => $mail::noticeKind())->unique();

        $this->assertNotEmpty($kinds);
        $this->assertSame([], $kinds->diff(NameInEmails::NAMING)->values()->all());
    }
}
