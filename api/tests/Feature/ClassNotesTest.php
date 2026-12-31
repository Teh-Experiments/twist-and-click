<?php

namespace Tests\Feature;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RecapPoster;
use App\Models\SessionRecap;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Recaps\RecapChanges;
use App\Support\Recaps\RecapCleanup;
use App\Support\Recaps\RecapFiles;
use App\Support\Recaps\RecapUploads;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Events\QueryExecuted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Testing\TestResponse;
use Tests\Support\MakesSchool;
use Tests\Support\SomeoneElseFirst;
use Tests\TestCase;

/**
 * The notes of a class date: who writes them and when, who reads them, and
 * how they live with the recap video of the same date.
 *
 * Now is Tuesday 2027-01-12 at 19:30 in Madrid. Lindy is on Tuesdays from
 * 19:00 to 20:00 (Ana teaches it, Lola dances in it), Balboa on Wednesdays.
 * The school has not switched recap videos on.
 */
class ClassNotesTest extends TestCase
{
    use MakesSchool, RefreshDatabase, SomeoneElseFirst;

    private User $manager;

    private User $ana;

    private User $lola;

    private Term $winter;

    private DanceClass $lindy;

    private DanceClass $balboa;

    private ClassSession $today;

    protected function setUp(): void
    {
        parent::setUp();
        config(['dance.recap_path' => sys_get_temp_dir().'/dance-notes-'.bin2hex(random_bytes(4))]);
        CarbonImmutable::setTestNow('2027-01-04 08:00:00');
        $this->makeSchool(['recaps_enabled' => false]);
        $this->manager = User::factory()->manager()->create();
        $this->ana = User::factory()->teacher()->create(['name' => 'Ana', 'teacher_scope' => 'assigned']);
        $this->lola = User::factory()->create(['name' => 'Lola']);
        $this->winter = $this->makeTerm('Winter', '2027-01-04', '2027-03-31', 'quarterly');
        $this->lindy = $this->makeClass();
        $this->balboa = $this->makeClass(weekday: 3, at: '20:00');
        $this->lindy->teachers()->attach($this->ana);
        app(SessionScheduler::class)->syncAll();
        Enrolment::query()->create(['user_id' => $this->lola->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->winter->id, 'role' => 'follower']);
        CarbonImmutable::setTestNow('2027-01-12 18:30:00');
        $this->today = $this->sessionOf($this->lindy, '2027-01-12');
    }

    protected function tearDown(): void
    {
        File::deleteDirectory(config('dance.recap_path'));
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function sessionOf(DanceClass $class, string $date): ClassSession
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('date', $date)->firstOrFail();
    }

    private function write(User $by, ClassSession $session, ?string $note, ?string $was = null): TestResponse
    {
        return $this->actingAs($by)->putJson("/api/sessions/{$session->id}/note", ['note' => $note, 'was' => $was]);
    }

    /** A finished video on this date, with its file and its still. */
    private function video(ClassSession $session, ?string $note = null): SessionRecap
    {
        $files = app(RecapFiles::class);
        $name = $files->newName();
        $files->append($name, 0, (string) file_get_contents(resource_path('demo/recap.mp4')));
        $recap = SessionRecap::query()->create([
            'class_session_id' => $session->id, 'user_id' => $this->ana->id, 'state' => SessionRecap::READY, 'file' => $name,
            'size' => 1000, 'received' => 1000, 'duration_seconds' => 8, 'note' => $note, 'published_at' => now(),
        ]);
        RecapPoster::query()->create(['session_recap_id' => $recap->id, 'image' => 'data:image/png;base64,AAAA', 'fingerprint' => 'abc']);

        return $recap;
    }

    public function test_a_teacher_writes_notes_without_recap_videos_and_the_class_reads_them(): void
    {
        $this->actingAs($this->ana)->getJson("/api/teacher/sessions/{$this->today->id}")
            ->assertJsonPath('data.recap', null)->assertJsonPath('data.can_add_recap', false)->assertJsonPath('data.can_add_note', true);

        $this->write($this->ana, $this->today, "Swingout\nCharleston")->assertOk()
            ->assertJsonPath('data.note', "Swingout\nCharleston")->assertJsonPath('data.author', 'Ana')
            ->assertJsonPath('data.video_url', null)->assertJsonPath('data.last_day', null)->assertJsonPath('data.file_missing', false);
        $this->getJson("/api/teacher/sessions/{$this->today->id}")->assertJsonPath('data.recap.note', "Swingout\nCharleston");
        $this->getJson('/api/teacher/sessions?from=2027-01-12&to=2027-01-12')->assertJsonPath('data.0.has_recap', true);
        $this->actingAs($this->manager)->getJson("/api/manager/sessions/{$this->today->id}")
            ->assertJsonPath('data.recap.note', "Swingout\nCharleston")->assertJsonPath('data.can_add_note', true);

        $id = $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.note', "Swingout\nCharleston")->assertJsonPath('data.0.missed', false)->json('data.0.id');
        $this->get("/api/recaps/{$id}/video")->assertNotFound();
        $this->get("/api/recaps/{$id}/poster")->assertNotFound();
        $this->actingAs(User::factory()->create())->getJson('/api/recaps')->assertJsonCount(0, 'data');
        // The managers' list weighs the videos: notes take no space.
        $this->actingAs($this->manager)->getJson('/api/recaps')->assertJsonCount(0, 'data')->assertJsonPath('space.used', 0);
    }

    public function test_who_writes_notes_and_when(): void
    {
        $this->write($this->lola, $this->today, 'x')->assertForbidden();
        $balboa = $this->sessionOf($this->balboa, '2027-01-06');
        $this->write($this->ana, $balboa, 'x')->assertNotFound();
        $this->write($this->manager, $balboa, 'x')->assertOk();

        $this->write($this->ana, $this->sessionOf($this->lindy, '2027-01-19'), 'x')->assertJsonValidationErrors(['note' => 'has started']);
        CarbonImmutable::setTestNow('2027-01-12 17:59:00');
        $this->write($this->ana, $this->today, 'x')->assertJsonValidationErrors(['note' => 'has started']);
        CarbonImmutable::setTestNow('2027-01-12 18:00:01');
        $this->today->update(['status' => 'cancelled']);
        $this->write($this->ana, $this->today, 'x')->assertJsonValidationErrors(['note' => 'has started']);
        $this->today->update(['status' => 'scheduled']);
        $this->write($this->ana, $this->today, str_repeat('ñ', RecapChanges::MAX_NOTE + 1))->assertJsonValidationErrors('note');
        $this->write($this->ana, $this->today, str_repeat('ñ', RecapChanges::MAX_NOTE))->assertOk();
    }

    public function test_notes_are_changed_and_deleted(): void
    {
        $this->write($this->ana, $this->today, null)->assertOk()->assertJsonPath('data', null);
        $id = $this->write($this->ana, $this->today, 'One')->json('data.id');
        $this->write($this->manager, $this->today, 'Two', 'One')->assertOk()->assertJsonPath('data.id', $id)->assertJsonPath('data.note', 'Two');
        $this->write($this->ana, $this->today, null, 'Two')->assertOk()->assertJsonPath('data', null);
        $this->assertSame(0, SessionRecap::query()->count());
    }

    public function test_two_teachers_writing_at_once_do_not_lose_the_first_ones_notes(): void
    {
        $this->someoneElseFirst('class_sessions', fn () => app(RecapChanges::class)->write($this->manager, $this->today, 'From the other teacher', null));
        $this->write($this->ana, $this->today, 'Mine')->assertJsonValidationErrors(['note' => 'Someone else has changed']);

        $this->write($this->manager, $this->today, 'First')->assertOk();
        $this->write($this->ana, $this->today, 'Mine', 'Older')->assertJsonValidationErrors(['note' => 'Someone else has changed']);
        $this->write($this->ana, $this->today, null, 'Older')->assertJsonValidationErrors(['note' => 'Someone else has changed']);
        $this->assertSame('First', SessionRecap::query()->sole()->note);
        // The answer got lost and the same is sent again.
        $this->write($this->manager, $this->today, 'First')->assertOk();
    }

    public function test_the_notes_outlive_the_video(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        $recap = $this->video($this->today, 'Swingout');
        $bare = $this->video($this->sessionOf($this->lindy, '2027-01-05'));
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.video_url', "api/recaps/{$recap->id}/video")->assertJsonPath('data.0.last_day', '2027-03-13');

        // Past its last day, before the cleanup and after it.
        CarbonImmutable::setTestNow('2027-03-14 10:00:00');
        $files = app(RecapFiles::class);
        foreach (['before', 'after'] as $when) {
            $this->getJson('/api/recaps')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $recap->id)
                ->assertJsonPath('data.0.note', 'Swingout')->assertJsonPath('data.0.video_url', null)
                ->assertJsonPath('data.0.poster_url', null)->assertJsonPath('data.0.duration_seconds', null);
            $this->get("/api/recaps/{$recap->id}/video")->assertNotFound();
            app(RecapCleanup::class)->clean();
        }
        $this->assertModelMissing($bare);
        $this->assertSame([], glob(config('dance.recap_path').'/*'));
        $this->assertSame(0, RecapPoster::query()->count());
        $this->assertSame(0, $files->used());
    }

    public function test_switching_videos_off_leaves_the_notes(): void
    {
        $recap = $this->video($this->today, 'Swingout');
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonPath('data.0.note', 'Swingout')->assertJsonPath('data.0.video_url', null);
        $this->get("/api/recaps/{$recap->id}/video")->assertNotFound();
        $this->actingAs($this->ana)->getJson("/api/teacher/sessions/{$this->today->id}")->assertJsonPath('data.recap.video_url', null);
        // Managers still find it in the settings, to delete it.
        $this->actingAs($this->manager)->getJson('/api/recaps')->assertJsonPath('data.0.size', 1000);
    }

    public function test_a_video_whose_file_is_gone_leaves_its_notes_to_the_students(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        $this->video($this->today, 'Swingout');
        File::cleanDirectory(config('dance.recap_path'));
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonPath('data.0.note', 'Swingout')->assertJsonPath('data.0.video_url', null);
    }

    public function test_deleting_the_video_keeps_the_notes_even_those_written_just_then(): void
    {
        $recap = $this->video($this->today);
        $this->someoneElseFirst('class_sessions', fn () => app(RecapChanges::class)->write($this->ana, $this->today, 'Just written', null));
        $this->actingAs($this->manager)->deleteJson("/api/recaps/{$recap->id}")->assertNoContent();
        $this->assertSame(['Just written', null, 0], [$recap->fresh()->note, $recap->fresh()->file, $recap->fresh()->size]);
        $this->assertSame([], glob(config('dance.recap_path').'/*'));
        // There is no video left to delete.
        $this->deleteJson("/api/recaps/{$recap->id}")->assertNoContent();
        $this->assertModelExists($recap);
    }

    public function test_an_upload_stopped_half_way_leaves_nothing_though_it_came_with_notes(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        CarbonImmutable::setTestNow('2027-01-12 20:00:00');
        $id = $this->actingAs($this->ana)->postJson("/api/sessions/{$this->today->id}/recap", ['size' => 1000, 'note' => 'Swingout'])->assertCreated()->json('id');
        $this->deleteJson("/api/recaps/{$id}")->assertNoContent();
        $this->assertSame(0, SessionRecap::query()->count());
    }

    public function test_a_video_added_to_a_date_with_notes_keeps_them(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        CarbonImmutable::setTestNow('2027-01-12 20:00:00');
        $send = function (?string $note): TestResponse {
            $video = (string) file_get_contents(resource_path('demo/recap.mp4'));
            $id = $this->actingAs($this->ana)->postJson("/api/sessions/{$this->today->id}/recap", ['size' => strlen($video), 'note' => $note])->assertCreated()->json('id');
            app(RecapUploads::class)->append(SessionRecap::query()->findOrFail($id), 0, $video);
            // While it is on its way, the other teacher writes on the date.
            $was = SessionRecap::query()->where('state', SessionRecap::READY)->first()?->note;
            $this->write($this->manager, $this->today, 'Swingout', $was)->assertOk();

            return $this->actingAs($this->ana)->postJson("/api/recaps/{$id}/finish")->assertOk();
        };
        $send(null)->assertJsonPath('data.note', 'Swingout');
        $send('Swingout')->assertJsonPath('data.note', 'Swingout');
        $send('Texas Tommy')->assertJsonPath('data.note', "Swingout\n\nTexas Tommy");
        $this->assertSame(1, SessionRecap::query()->count());
    }

    public function test_notes_without_a_video_have_no_last_day(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        $recap = $this->video($this->today, 'Swingout');
        $this->actingAs($this->ana)->getJson("/api/teacher/sessions/{$this->today->id}")->assertJsonPath('data.recap.last_day', '2027-03-13');
        File::cleanDirectory(config('dance.recap_path'));
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonPath('data.0.id', $recap->id)->assertJsonPath('data.0.last_day', null);
        Setting::current()->update(['recaps_enabled' => false]);
        $this->getJson('/api/recaps')->assertJsonPath('data.0.last_day', null);
    }

    public function test_the_calendar_tells_a_video_from_notes_alone(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        $day = fn () => $this->actingAs($this->ana)->getJson('/api/teacher/sessions?from=2027-01-12&to=2027-01-12')->assertOk()->json('data.0');
        $this->write($this->ana, $this->today, 'Swingout')->assertOk();
        $this->assertSame([true, false], [$day()['has_recap'], $day()['has_video']]);
        SessionRecap::query()->delete();
        $this->video($this->today);
        $this->assertSame([true, true], [$day()['has_recap'], $day()['has_video']]);
        Setting::current()->update(['recaps_enabled' => false]);
        $this->assertSame([false, false], [$day()['has_recap'], $day()['has_video']]);
    }

    public function test_notes_joined_past_the_limit_can_still_be_edited(): void
    {
        $long = str_repeat('a', RecapChanges::MAX_NOTE)."\n\n".str_repeat('b', 500);
        $this->video($this->today, $long);
        $this->write($this->ana, $this->today, 'c'.$long, $long)->assertJsonValidationErrors('note');
        $this->write($this->ana, $this->today, 'c'.substr($long, 1), $long)->assertOk();
        $this->write($this->ana, $this->today, 'Short', 'c'.substr($long, 1))->assertOk();
        $this->write($this->ana, $this->today, $long, 'Short')->assertJsonValidationErrors('note');
    }

    public function test_no_notes_on_a_date_cancelled_just_then(): void
    {
        $this->someoneElseFirst('class_sessions', fn () => ClassSession::query()->whereKey($this->today->id)->update(['status' => 'cancelled']));
        $this->write($this->ana, $this->today, 'x')->assertJsonValidationErrors(['note' => 'has started']);
    }

    public function test_the_video_replaced_goes_in_the_same_step_as_its_notes_are_read(): void
    {
        Setting::current()->update(['recaps_enabled' => true]);
        CarbonImmutable::setTestNow('2027-01-12 20:00:00');
        $old = $this->video($this->today, 'Swingout');
        $video = (string) file_get_contents(resource_path('demo/recap.mp4'));
        $id = $this->actingAs($this->ana)->postJson("/api/sessions/{$this->today->id}/recap", ['size' => strlen($video), 'note' => null])->assertCreated()->json('id');
        app(RecapUploads::class)->append(SessionRecap::query()->findOrFail($id), 0, $video);
        // Its rows used to go after the date was let go, with any notes written meanwhile.
        $left = null;
        $depth = DB::transactionLevel();
        DB::listen(function (QueryExecuted $q) use (&$left, $depth) {
            if (str_starts_with($q->sql, 'delete from') && str_contains($q->sql, 'session_recaps')) {
                $left ??= DB::transactionLevel() > $depth;
            }
        });
        $this->postJson("/api/recaps/{$id}/finish")->assertOk()->assertJsonPath('data.note', 'Swingout');
        $this->assertTrue($left);
        $this->assertModelMissing($old);
        $this->assertFileDoesNotExist(app(RecapFiles::class)->path((string) $old->file));
    }
}
