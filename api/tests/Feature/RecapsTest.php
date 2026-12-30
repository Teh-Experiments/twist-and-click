<?php

namespace Tests\Feature;

use App\Http\Controllers\RecapController;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Room;
use App\Models\SessionRecap;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Demo\DemoSchool;
use App\Support\Recaps\RecapCleanup;
use App\Support\Recaps\RecapFiles;
use App\Support\Recaps\RecapUploads;
use App\Support\Recaps\RecapVideo;
use App\Support\Schedule\SessionScheduler;
use App\Support\System\DatabaseBackup;
use App\Support\System\DatabaseRestore;
use Carbon\CarbonImmutable;
use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\Support\MakesSchool;
use Tests\Support\SomeoneElseFirst;
use Tests\TestCase;

/**
 * Class recap videos: who adds them and when, the upload in pieces, who
 * watches them, and when they go away.
 *
 * Now is Tuesday 2027-01-12 at 21:00 in Madrid. Lindy is on Tuesdays from
 * 19:00 to 20:00 (Ana teaches it, Lola dances in it), Balboa on Wednesdays.
 */
class RecapsTest extends TestCase
{
    use MakesSchool, RefreshDatabase, SomeoneElseFirst;

    private const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

    private User $manager;

    private User $ana;

    private User $lola;

    private Term $term;

    private DanceClass $lindy;

    private DanceClass $balboa;

    private string $video;

    protected function setUp(): void
    {
        parent::setUp();
        config(['dance.recap_path' => sys_get_temp_dir().'/dance-recaps-'.bin2hex(random_bytes(4))]);
        $this->video = (string) file_get_contents(resource_path('demo/recap.mp4'));

        CarbonImmutable::setTestNow('2027-01-04 08:00:00');
        $this->makeSchool(['recaps_enabled' => true]);
        $this->manager = User::factory()->manager()->create();
        $this->ana = User::factory()->teacher()->create(['name' => 'Ana']);
        $this->lola = User::factory()->create(['name' => 'Lola']);

        $this->term = $this->makeTerm('Winter', '2027-01-04', '2027-03-31', 'quarterly');
        $this->lindy = $this->makeClass();
        $this->balboa = $this->makeClass(weekday: 3, at: '20:00');
        $this->lindy->teachers()->attach($this->ana);
        app(SessionScheduler::class)->syncAll();
        $this->enrol($this->lola, 'follower');
        CarbonImmutable::setTestNow('2027-01-12 20:00:00');
    }

    protected function tearDown(): void
    {
        File::deleteDirectory(config('dance.recap_path'));
        CarbonImmutable::setTestNow();
        parent::tearDown();
    }

    private function piece(int $recap, int $at, string $bytes): TestResponse
    {
        return $this->call('PUT', "/api/recaps/{$recap}/pieces?at={$at}", server: [
            'CONTENT_TYPE' => 'application/octet-stream', 'HTTP_ACCEPT' => 'application/json',
        ], content: $bytes);
    }

    /** Uploads a whole recap as this person and returns the last answer. */
    private function upload(User $by, ClassSession $session, ?string $video = null, ?string $note = null): TestResponse
    {
        $video ??= $this->video;
        $id = $this->actingAs($by)->postJson("/api/sessions/{$session->id}/recap", ['size' => strlen($video), 'note' => $note])->assertCreated()->json('id');
        foreach (str_split($video, 50_000) as $i => $part) {
            $this->piece($id, $i * 50_000, $part)->assertOk();
        }

        return $this->postJson("/api/recaps/{$id}/finish", ['poster' => self::PNG]);
    }

    /** One already there, without its video.
     *
     * @param  array<string, mixed>  $with */
    private function recap(array $with = []): SessionRecap
    {
        return SessionRecap::query()->create($with + [
            'class_session_id' => $this->sessionOn('2027-01-05')->id, 'user_id' => $this->manager->id,
            'file' => Str::random(20).'.mp4', 'size' => 100, 'state' => 'ready', 'published_at' => now(),
        ]);
    }

    public function test_a_teacher_adds_a_recap_and_the_class_watches_it(): void
    {
        $session = $this->sessionOn('2027-01-12');
        Absence::query()->create(['user_id' => $this->lola->id, 'class_session_id' => $session->id, 'noticed_at' => now(), 'late' => false, 'recorded_by' => $this->lola->id]);
        $this->actingAs($this->ana)->getJson("/api/teacher/sessions/{$session->id}")
            ->assertJsonPath('data.recap', null)->assertJsonPath('data.can_add_recap', true);

        $recap = $this->upload($this->ana, $session, note: 'Swingout from closed')
            ->assertOk()
            ->assertJsonPath('data.note', 'Swingout from closed')
            ->assertJsonPath('data.author', 'Ana')
            ->assertJsonPath('data.duration_seconds', 8)
            ->assertJsonPath('data.last_day', '2027-03-13')
            ->json('data');
        $this->getJson("/api/teacher/sessions/{$session->id}")->assertJsonPath('data.recap.id', $recap['id']);
        $this->getJson('/api/teacher/sessions?from=2027-01-12&to=2027-01-12')
            ->assertJsonPath('data.0.has_recap', true)->assertJsonPath('data.0.can_add_recap', true);

        $this->actingAs($this->lola)->getJson('/api/recaps')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.date', '2027-01-12')
            ->assertJsonPath('data.0.start', '19:00')
            ->assertJsonPath('data.0.missed', true)
            ->assertJsonPath('data.0.cancelled', false)
            ->assertJsonPath('seen_at', null)
            ->assertJsonPath('space', null);
        $session->update(['status' => 'cancelled']);
        $this->getJson('/api/recaps')->assertJsonPath('data.0.cancelled', true);
        $session->update(['status' => 'scheduled']);
        // On a pause that day, they missed it too.
        Absence::query()->delete();
        $this->getJson('/api/recaps')->assertJsonPath('data.0.missed', false);
        $this->lola->pauses()->create(['starts_on' => '2027-01-11', 'ends_on' => '2027-01-17']);
        $this->getJson('/api/recaps')->assertJsonPath('data.0.missed', true);
        $this->get('/'.$recap['poster_url'])->assertOk()->assertHeader('Content-Type', 'image/png');
        $this->postJson('/api/recaps/seen')->assertOk();
        $this->assertNotNull($this->lola->fresh()->recaps_seen_at);
        $this->getJson('/api/session')->assertJsonPath('school.recaps', true);
    }

    public function test_the_video_is_sent_in_the_parts_the_browser_asks_for(): void
    {
        $url = '/'.$this->upload($this->ana, $this->sessionOn('2027-01-12'))->json('data.video_url');
        $size = strlen($this->video);
        $this->actingAs($this->lola);

        $this->get($url, ['Range' => 'bytes=0-1'])->assertStatus(206)
            ->assertHeader('Content-Range', "bytes 0-1/{$size}")->assertHeader('Content-Type', 'video/mp4')
            ->assertContent(substr($this->video, 0, 2));
        $this->get($url, ['Range' => 'bytes=1000-'])->assertStatus(206)->assertContent(substr($this->video, 1000));
        $this->get($url, ['Range' => 'bytes=-10'])->assertStatus(206)->assertContent(substr($this->video, -10));
        $this->get($url, ['Range' => 'bytes=0-999999999'])->assertHeader('Content-Range', 'bytes 0-'.($size - 1)."/{$size}");
        $this->get($url, ['Range' => "bytes={$size}-"])->assertStatus(416)->assertHeader('Content-Range', "bytes */{$size}");
        $this->assertSame($this->video, $this->get($url)->assertOk()->streamedContent());

        // A long one never goes out whole in one answer.
        $file = app(RecapFiles::class)->path(SessionRecap::query()->firstOrFail()->file);
        file_put_contents($file, str_repeat('x', RecapController::PART + 500));
        clearstatcache();
        $this->assertSame(RecapController::PART, strlen((string) $this->get($url, ['Range' => 'bytes=0-'])->getContent()));
    }

    public function test_only_people_on_the_class_list_that_day_watch(): void
    {
        $recap = $this->upload($this->ana, $this->sessionOn('2027-01-12'))->json('data');
        $left = User::factory()->create();
        $this->enrol($left, 'follower', more: ['ends_on' => '2027-01-11']);
        $late = User::factory()->create();
        $this->enrol($late, 'follower', more: ['starts_on' => '2027-01-13']);
        $lastDay = User::factory()->create();
        $this->enrol($lastDay, 'follower', more: ['starts_on' => '2027-01-12', 'ends_on' => '2027-01-12']);
        $other = User::factory()->create();
        $this->enrol($other, 'follower', $this->balboa);
        $cover = User::factory()->create();
        $gaveBack = User::factory()->create();
        foreach ([[$cover, null], [$gaveBack, now()]] as [$student, $released]) {
            SpotClaim::query()->create(['user_id' => $student->id, 'class_session_id' => $recap['session_id'], 'role' => 'leader', 'claimed_at' => now(), 'released_at' => $released]);
        }
        $otherTeacher = User::factory()->teacher()->create(['teacher_scope' => 'assigned']);

        foreach ([$this->lola, $lastDay, $cover, $this->ana, $this->manager] as $user) {
            $this->actingAs($user)->getJson('/api/recaps')->assertJsonCount(1, 'data');
            $this->get('/'.$recap['video_url'], ['Range' => 'bytes=0-9'])->assertStatus(206);
        }
        foreach ([$left, $late, $other, $gaveBack, $otherTeacher] as $user) {
            $this->actingAs($user)->getJson('/api/recaps')->assertJsonCount(0, 'data');
            $this->get('/'.$recap['video_url'], ['Range' => 'bytes=0-9'])->assertNotFound();
            $this->get('/'.$recap['poster_url'])->assertNotFound();
        }
    }

    public function test_who_adds_a_recap_and_when(): void
    {
        $today = $this->sessionOn('2027-01-12');
        $post = fn (ClassSession $s) => $this->postJson("/api/sessions/{$s->id}/recap", ['size' => 1000]);

        $this->actingAs($this->lola);
        $post($today)->assertForbidden();
        // Ana only sees her own classes; the manager all of them.
        $this->ana->update(['teacher_scope' => 'assigned']);
        $balboa = $this->sessionOn('2027-01-06', $this->balboa);
        $this->actingAs($this->ana);
        $post($balboa)->assertNotFound();
        $this->actingAs($this->manager);
        $post($balboa)->assertCreated();

        $post($this->sessionOn('2027-01-19'))->assertJsonValidationErrors('size');
        CarbonImmutable::setTestNow('2027-01-12 18:59:00');
        $post($today)->assertJsonValidationErrors('size');
        CarbonImmutable::setTestNow('2027-01-12 19:00:01');
        $post($today)->assertCreated();
        $today->update(['status' => 'cancelled']);
        $post($today)->assertJsonValidationErrors('size');
        // Too old to be kept any longer.
        CarbonImmutable::setTestNow('2027-03-08 10:00:00');
        $post($balboa)->assertJsonValidationErrors('size');
        CarbonImmutable::setTestNow('2027-01-12 20:00:00');
        // Switched off with the page still open: it says so, not that the class isn't over.
        Setting::current()->update(['recaps_enabled' => false]);
        $post($balboa)->assertForbidden()->assertJsonPath('switched_off', true)->assertJsonPath('message', __('recaps.off'));
    }

    public function test_a_cut_off_upload_goes_on_where_it_stopped(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $id = $this->actingAs($this->ana)->postJson("/api/sessions/{$session->id}/recap", ['size' => strlen($this->video)])->json('id');
        $this->piece($id, 0, substr($this->video, 0, 1000))->assertJsonPath('received', 1000);
        // The answer got lost and the same piece comes again: nothing is written twice.
        $this->piece($id, 0, substr($this->video, 0, 1000))->assertJsonPath('received', 1000);
        $this->piece($id, 5000, 'far ahead')->assertJsonPath('received', 1000);
        // Bytes left on disk by a piece that was cut half-way are written over.
        file_put_contents(app(RecapFiles::class)->path(SessionRecap::query()->findOrFail($id)->file), 'rubbish', FILE_APPEND);
        $this->piece($id, 1000, substr($this->video, 1000))->assertJsonPath('received', strlen($this->video));
        $this->piece($id, strlen($this->video), 'too much')->assertJsonValidationErrors('at');

        // Nobody else goes on with it or sees it before it is finished.
        $this->actingAs($this->manager)->postJson("/api/recaps/{$id}/finish")->assertNotFound();
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonCount(0, 'data');
        $this->actingAs($this->ana)->postJson("/api/recaps/{$id}/finish")->assertOk()->assertJsonPath('data.poster_url', null);
        $this->piece($id, 0, 'again')->assertNotFound();
    }

    public function test_a_file_that_is_not_an_h264_video_is_thrown_away(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $iphone = str_replace('avc1', 'hvc1', $this->video);
        // The length, in the video's index: 8 seconds made 8,000.
        $at = strpos($this->video, 'mvhd') + 20;
        $long = substr_replace($this->video, pack('N', unpack('N', substr($this->video, $at, 4))[1] * 1000), $at, 4);
        foreach (['<?php echo 1;', $iphone, substr($this->video, 0, 5000), $long] as $bad) {
            $this->upload($this->ana, $session, $bad)->assertJsonValidationErrors('file');
        }
        $this->assertSame(0, SessionRecap::query()->count());
        $this->assertSame([], glob(config('dance.recap_path').'/*'));

        // Finishing before everything is in.
        $id = $this->postJson("/api/sessions/{$session->id}/recap", ['size' => strlen($this->video)])->json('id');
        $this->piece($id, 0, 'x');
        $this->postJson("/api/recaps/{$id}/finish")->assertJsonValidationErrors('file');
        $this->postJson("/api/sessions/{$session->id}/recap", ['size' => 200_000_001])->assertJsonValidationErrors(['size' => '200 MB']);
        $this->assertFalse(RecapVideo::duration('/no/such/file'));
    }

    public function test_the_length_is_read_from_every_kind_of_index(): void
    {
        $box = fn (string $type, string $data) => pack('N', strlen($data) + 8).$type.$data;
        $read = function (string $bytes) {
            $file = tempnam(sys_get_temp_dir(), 'mp4');
            file_put_contents($file, $bytes);

            return tap(RecapVideo::duration($file), fn () => unlink($file));
        };
        $ftyp = $box('ftyp', 'isom');
        $long = "\1\0\0\0".str_repeat("\0", 16).pack('N', 600).pack('J', 600 * 42);
        // A 64-bit size before the index, long numbers in it, and an index that runs to the end of the file.
        $wide = pack('N', 1).'mdat'.pack('J', 20).'data';
        $this->assertSame(42, $read($ftyp.$wide.$box('moov', $box('mvhd', $long).'avc1')));
        $this->assertSame(42, $read($ftyp.pack('N', 0).'moov'.$box('mvhd', $long).'avc1'));
        $this->assertNull($read($ftyp.$box('moov', 'avc1')));
        $this->assertFalse($read($ftyp.$box('mdat', 'no index')));
        $this->assertFalse($read($ftyp.pack('N', 99).'moov'));
    }

    public function test_two_recaps_of_a_class_finished_at_once_leave_the_later_one(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $sent = function (User $by) use ($session): int {
            $id = $this->actingAs($by)->postJson("/api/sessions/{$session->id}/recap", ['size' => strlen($this->video)])->assertCreated()->json('id');
            $this->piece($id, 0, $this->video)->assertOk();

            return $id;
        };
        [$first, $second] = [$sent($this->manager), $sent($this->ana)];
        $this->someoneElseFirst('class_sessions', fn () => app(RecapUploads::class)->finish(SessionRecap::query()->findOrFail($first), null));

        $this->postJson("/api/recaps/{$second}/finish", ['poster' => self::PNG])->assertOk()->assertJsonPath('data.id', $second);

        // Each used to delete the other, and the class was left with none.
        $this->assertSame([[$second, SessionRecap::READY]], SessionRecap::query()->get()->map(fn (SessionRecap $r) => [$r->id, $r->state])->all());
    }

    public function test_the_last_step_asked_again_answers_the_same_and_keeps_the_recap(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $id = $this->upload($this->ana, $session)->json('data.id');

        $this->postJson("/api/recaps/{$id}/finish", ['poster' => null])->assertOk()->assertJsonPath('data.id', $id);
        $this->assertSame([$id], SessionRecap::query()->pluck('id')->all());
        // Only for whoever sent it.
        $this->actingAs(User::factory()->manager()->create())->postJson("/api/recaps/{$id}/finish")->assertNotFound();
    }

    public function test_a_new_recap_replaces_the_old_one_only_when_it_is_ready(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $old = $this->upload($this->ana, $session)->json('data.id');
        $file = app(RecapFiles::class)->path(SessionRecap::query()->findOrFail($old)->file);
        // Only room for one: the replaced one gives its space back.
        Setting::current()->update(['recap_space_mb' => 1]);
        $bigger = str_pad($this->video, 900_000, "\0");
        $this->postJson("/api/sessions/{$session->id}/recap", ['size' => strlen($bigger)])->assertCreated();
        $this->getJson("/api/teacher/sessions/{$session->id}")->assertJsonPath('data.recap.id', $old);

        $new = $this->upload($this->ana, $session)->json('data.id');
        $this->assertSame([$new], SessionRecap::query()->pluck('id')->all());
        $this->assertFileDoesNotExist($file);

        // Another date does not fit.
        $this->postJson('/api/sessions/'.$this->sessionOn('2027-01-05')->id.'/recap', ['size' => 900_000])
            ->assertJsonValidationErrors(['size' => 'no space']);
    }

    public function test_a_recap_is_deleted_by_whoever_sees_the_class(): void
    {
        $this->ana->update(['teacher_scope' => 'assigned']);
        $mine = $this->upload($this->manager, $this->sessionOn('2027-01-12'))->json('data.id');
        $balboa = $this->upload($this->manager, $this->sessionOn('2027-01-06', $this->balboa))->json('data.id');

        $this->actingAs($this->ana);
        $this->deleteJson("/api/recaps/{$balboa}")->assertNotFound();
        $this->deleteJson("/api/recaps/{$mine}")->assertNoContent();
        $this->actingAs($this->lola)->deleteJson("/api/recaps/{$balboa}")->assertForbidden();
        $this->assertCount(1, glob(config('dance.recap_path').'/*'));

        // Switched off: only managers still see them, to delete them.
        Setting::current()->update(['recaps_enabled' => false]);
        $this->actingAs($this->manager)->getJson('/api/recaps')->assertJsonCount(1, 'data')
            ->assertJsonPath('space', ['used' => strlen($this->video), 'limit' => 5 * 1024 ** 3]);
        $this->ana->update(['teacher_scope' => 'all']);
        $this->actingAs($this->ana->fresh())->getJson('/api/recaps')->assertJsonCount(0, 'data');
    }

    public function test_recaps_go_away_after_the_schools_number_of_days(): void
    {
        $recap = $this->upload($this->ana, $this->sessionOn('2027-01-12'))->json('data');
        $unfinished = $this->postJson('/api/sessions/'.$this->sessionOn('2027-01-05')->id.'/recap', ['size' => 10])->json('id');
        $this->piece($unfinished, 0, 'x');
        $orphan = config('dance.recap_path').'/left-by-a-deleted-class.mp4';
        touch($orphan, time() - 7200);
        $cleanup = app(RecapCleanup::class);

        $cleanup->clean();
        $this->assertFileDoesNotExist($orphan);
        $this->assertSame(2, SessionRecap::query()->count());
        CarbonImmutable::setTestNow('2027-01-13 20:01:00');
        $cleanup->clean();
        $this->assertNull(SessionRecap::query()->find($unfinished));

        // The last day, still there; the next one, gone at once and then deleted.
        CarbonImmutable::setTestNow('2027-03-13 10:00:00');
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonCount(1, 'data');
        CarbonImmutable::setTestNow('2027-03-14 10:00:00');
        Cache::put('recaps:cleaned:2027-03-14', true, now()->addDay());
        $this->getJson('/api/recaps')->assertJsonCount(0, 'data');
        $this->get('/'.$recap['video_url'])->assertNotFound();
        $this->assertSame(1, SessionRecap::query()->count());
        Cache::forget('recaps:cleaned:2027-03-14');
        $cleanup->cleanIfDue();
        $this->assertSame(0, SessionRecap::query()->count());
        $this->assertSame([], glob(config('dance.recap_path').'/*'));
    }

    public function test_the_scheduled_task_cleans_once_a_day_whatever_minute_it_runs_at(): void
    {
        $this->upload($this->ana, $this->sessionOn('2027-01-12'));
        $clean = collect(app(Schedule::class)->events())->firstOrFail(fn (Event $e) => $e->description === 'recaps:clean');

        // The hosting starts it at two, seven, twelve... minutes past: never at 00:00.
        CarbonImmutable::setTestNow('2027-03-13 09:02:00');
        $this->assertTrue($clean->isDue(app()));
        $clean->run(app());
        $this->assertSame(1, SessionRecap::query()->count());
        CarbonImmutable::setTestNow('2027-03-14 09:07:00');
        $clean->run(app());
        $this->assertSame(0, SessionRecap::query()->count());

        // The rest of that day it has nothing to do.
        $orphan = config('dance.recap_path').'/left-by-a-deleted-class.mp4';
        touch($orphan, time() - 7200);
        CarbonImmutable::setTestNow('2027-03-14 21:12:00');
        $clean->run(app());
        $this->assertFileExists($orphan);
    }

    public function test_a_school_can_keep_recaps_with_no_last_day(): void
    {
        $base = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en'];
        $this->actingAs($this->manager)->putJson('/api/manager/settings', $base + ['recap_days' => null])
            ->assertOk()->assertJsonPath('recap_days', null);
        $session = $this->sessionOn('2027-01-12');
        $recap = $this->upload($this->ana, $session)->assertJsonPath('data.last_day', null)->json('data');

        CarbonImmutable::setTestNow('2029-01-12 10:00:00');
        app(RecapCleanup::class)->clean();
        $this->actingAs($this->lola)->getJson('/api/recaps')
            ->assertJsonPath('days', null)->assertJsonPath('data.0.id', $recap['id']);
        $this->get('/'.$recap['video_url'])->assertSuccessful();
        $this->actingAs($this->ana)->getJson("/api/teacher/sessions/{$session->id}")
            ->assertJsonPath('data.recap.id', $recap['id'])->assertJsonPath('data.can_add_recap', true);
        $this->actingAs($this->manager)->getJson('/api/recaps')->assertJsonCount(1, 'data');

        // Back to a number of days: the old ones go.
        $this->putJson('/api/manager/settings', $base + ['recap_days' => 180])->assertOk();
        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonCount(0, 'data');
        app(RecapCleanup::class)->clean();
        $this->assertSame(0, SessionRecap::query()->count());
    }

    public function test_a_recap_whose_file_is_gone_is_hidden_from_students(): void
    {
        $recap = $this->upload($this->ana, $this->sessionOn('2027-01-12'))->json('data');
        File::cleanDirectory(config('dance.recap_path'));

        $this->actingAs($this->lola)->getJson('/api/recaps')->assertJsonCount(0, 'data');
        $this->get('/'.$recap['video_url'])->assertNotFound();
        $this->actingAs($this->manager)->getJson('/api/recaps')->assertJsonPath('data.0.file_missing', true);
    }

    public function test_moving_a_class_keeps_todays_date_when_it_has_a_recap(): void
    {
        $session = $this->sessionOn('2027-01-12');
        $this->upload($this->ana, $session);
        $this->lindy->update(['weekday' => 4]);
        app(SessionScheduler::class)->syncClass($this->lindy);

        $this->assertModelExists($session);
        $this->assertFalse(ClassSession::query()->where('dance_class_id', $this->lindy->id)->where('date', '2027-01-19')->exists());
    }

    public function test_managers_set_the_days_and_space_and_health_watches_them(): void
    {
        $base = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en'];
        $this->actingAs($this->manager)->putJson('/api/manager/settings', $base + ['recaps_enabled' => true, 'recap_days' => 90, 'recap_space_mb' => 500])
            ->assertOk()->assertJsonPath('recap_days', 90);
        $this->putJson('/api/manager/settings', $base + ['recap_days' => 45, 'recap_space_mb' => 1])->assertJsonValidationErrors(['recap_days', 'recap_space_mb']);

        $state = fn () => collect($this->getJson('/api/manager/system/health')->json('checks'))->firstWhere('key', 'recaps')['state'] ?? null;
        $this->assertSame('ok', $state());
        SessionRecap::query()->create(['class_session_id' => $this->sessionOn('2027-01-12')->id, 'file' => 'x.mp4', 'size' => 480_000_000]);
        $this->assertSame('warn', $state());
        config(['dance.recap_path' => '/proc/nowhere']);
        $this->assertSame('fail', $state());
        Setting::current()->update(['recaps_enabled' => false]);
        $this->assertNull($state());
    }

    public function test_the_demo_school_has_recaps_and_takes_them_along(): void
    {
        Setting::current()->update(['recaps_enabled' => false]);
        foreach ([DanceClass::class, Term::class, Discipline::class, Room::class] as $model) {
            $model::query()->delete();
        }
        // Well into a term, so the student has had a few classes.
        CarbonImmutable::setTestNow('2027-02-16 20:00:00');
        $student = User::factory()->create();
        app(DemoSchool::class)->build($student);

        $recaps = $this->actingAs($student)->getJson('/api/recaps')->assertOk()->json('data');
        $this->assertGreaterThanOrEqual(3, count($recaps));
        $this->get('/'.$recaps[0]['video_url'], ['Range' => 'bytes=0-9'])->assertStatus(206);
        $this->assertSame(0, app(RecapFiles::class)->used());

        // The school's own notes don't need the videos on.
        $own = SessionRecap::query()->create(['class_session_id' => $this->ownDate()->id, 'user_id' => $this->ana->id, 'state' => SessionRecap::READY, 'size' => 0, 'note' => 'Swingout', 'published_at' => now()]);
        app(DemoSchool::class)->remove();
        $this->assertSame([$own->id], SessionRecap::query()->pluck('id')->all());
        $this->assertFalse(Setting::current()->recaps_enabled);
        $this->assertFileExists(resource_path('demo/recap.mp4'));
    }

    /** A date held of a class the school added beside the demo ones. */
    private function ownDate(): ClassSession
    {
        $class = $this->makeClass('Own style', weekday: 1, room: 'Own room');
        $term = Term::query()->create(['name' => 'Own', 'starts_on' => '2027-02-15', 'ends_on' => '2027-02-15', 'period' => 'monthly']);

        return ClassSession::query()->create([
            'dance_class_id' => $class->id, 'term_id' => $term->id, 'date' => '2027-02-15',
            'starts_at' => '2027-02-15 18:00:00', 'ends_at' => '2027-02-15 19:00:00', 'status' => 'scheduled',
        ]);
    }

    public function test_a_whole_video_is_not_kept_by_shared_caches(): void
    {
        $id = $this->upload($this->ana, $this->sessionOn('2027-01-12'))->assertOk()->json('data.id');
        $headers = $this->actingAs($this->lola)->get("/api/recaps/{$id}/video")->assertOk()->headers;
        $this->assertTrue($headers->hasCacheControlDirective('private'));
        $this->assertFalse($headers->hasCacheControlDirective('public'));
    }

    public function test_a_person_has_at_most_three_unfinished_uploads(): void
    {
        $this->actingAs($this->manager);
        CarbonImmutable::setTestNow('2027-01-20 22:00:00');
        $ids = [];
        foreach ([[$this->lindy, '2027-01-12'], [$this->balboa, '2027-01-13'], [$this->lindy, '2027-01-19'], [$this->balboa, '2027-01-20']] as [$class, $date]) {
            $ids[] = $this->postJson('/api/sessions/'.$this->sessionOn($date, $class)->id.'/recap', ['size' => 1000])->assertCreated()->json('id');
        }
        $this->assertSame(array_slice($ids, 1), SessionRecap::query()->orderBy('id')->pluck('id')->all());
    }

    public function test_a_teacher_taken_off_the_class_cannot_finish_a_recap(): void
    {
        $id = $this->actingAs($this->ana)->postJson("/api/sessions/{$this->sessionOn('2027-01-12')->id}/recap", ['size' => strlen($this->video)])->assertCreated()->json('id');
        $this->lindy->teachers()->detach($this->ana);
        $this->ana->update(['teacher_scope' => 'assigned']);
        $this->piece($id, 0, substr($this->video, 0, 50_000))->assertNotFound();
        $this->postJson("/api/recaps/{$id}/finish", ['poster' => self::PNG])->assertNotFound();
    }

    public function test_the_videos_since_a_database_copy_wait_a_month_for_it_to_be_undone(): void
    {
        config(['dance.backup_path' => storage_path('framework/testing/copies-'.uniqid())]);
        $older = app(DatabaseBackup::class)->create('manual');
        $recap = $this->upload($this->ana, $this->sessionOn('2027-01-12'))->json('data');
        $file = config('dance.recap_path').'/'.SessionRecap::query()->sole()->file;
        touch($file, time() - 7200);
        $newer = app(DatabaseBackup::class)->create('manual');

        app(DatabaseRestore::class)->from($older);
        $this->assertSame(0, SessionRecap::query()->count());
        app(RecapCleanup::class)->clean();
        $this->assertFileExists($file);

        app(DatabaseRestore::class)->from($newer);
        $this->actingAs($this->lola)->get('/'.$recap['video_url'])->assertSuccessful();

        // Nobody undid it: a month later the space is free again.
        app(DatabaseRestore::class)->from($older);
        touch($file, time() - 86400);
        clearstatcache();
        app(RecapCleanup::class)->clean();
        $this->assertFileDoesNotExist($file);
        File::deleteDirectory(config('dance.backup_path'));
    }

    public function test_without_a_scheduled_task_old_recaps_go_while_people_use_the_app(): void
    {
        $this->upload($this->ana, $this->sessionOn('2027-01-12'));
        CarbonImmutable::setTestNow('2027-03-14 09:07:00');
        $this->withoutDefer();
        $this->actingAs($this->lola)->getJson('/api/events')->assertOk();
        $this->assertSame(0, SessionRecap::query()->count());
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
}
