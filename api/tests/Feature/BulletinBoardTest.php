<?php

namespace Tests\Feature;

use App\Enums\BoardKind;
use App\Enums\NoticeGroup;
use App\Mail\BoardNews;
use App\Models\BoardInterest;
use App\Models\BoardPost;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Partners\BulletinBoard;
use App\Support\Privacy\ErasePerson;
use App\Support\Push\Notices;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\Support\FakePushService;
use Tests\Support\SomeoneElseFirst;

/** Students look for someone to enrol or practise with, and only give their address to those they say yes to. */
class BulletinBoardTest extends CouplesTestCase
{
    use SomeoneElseFirst;

    protected function setUp(): void
    {
        parent::setUp();
        $this->ana->update(['name' => 'Ana López']);
        $this->ben->update(['name' => 'Ben Ruiz']);
    }

    /** @param  array<string, mixed>  $changes */
    private function forClass(User $who, array $changes = []): TestResponse
    {
        return $this->actingAs($who)->postJson('/api/student/board', $changes + [
            'kind' => 'class', 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'follower',
        ]);
    }

    /** @param  array<string, mixed>  $changes */
    private function toPractise(User $who, array $changes = []): TestResponse
    {
        return $this->actingAs($who)->postJson('/api/student/board', $changes + [
            'kind' => 'practice', 'discipline_id' => $this->lindy->discipline_id, 'level_id' => $this->lindy->level_id,
            'company' => 'person', 'role' => 'leader', 'weekdays' => [6, 1], 'times' => ['evening'], 'goals' => ['technique'],
        ]);
    }

    private function show(User $who, int $post): TestResponse
    {
        return $this->actingAs($who)->putJson("/api/student/board/{$post}/interest");
    }

    private function board(User $who): TestResponse
    {
        return $this->actingAs($who)->getJson('/api/student/board')->assertOk();
    }

    public function test_only_a_yes_gives_the_address_of_whoever_posted(): void
    {
        $post = $this->forClass($this->ana)->assertCreated()->assertJsonPath('data.until', '2027-02-28')->json('data.id');
        $seen = $this->board($this->ben)->assertJsonPath('posts.0.name', 'Ana')->assertJsonPath('posts.0.role', 'follower')
            ->assertJsonPath('posts.0.class.id', $this->lindy->id)->assertJsonPath('posts.0.interest', null)->assertJsonPath('mine', []);
        $this->assertStringNotContainsString('López', (string) $seen->getContent());

        $this->show($this->ben, $post)->assertNoContent();
        $this->show($this->ben, $post)->assertNoContent();
        $this->assertSame(['Ana López: Ben Ruiz is interested in your post on the bulletin board'], $this->mails());
        $waiting = $this->board($this->ben)->assertJsonPath('posts.0.interest', 'pending')->assertJsonPath('contacts', []);
        $this->assertStringNotContainsString('ana@example.com', (string) $waiting->getContent());

        $mine = $this->board($this->ana)->assertJsonPath('posts', [])->assertJsonPath('mine.0.interested.0.name', 'Ben Ruiz');
        $this->assertStringNotContainsString('ben@example.com', (string) $mine->getContent());
        $interest = $mine->json('mine.0.interested.0.id');
        $this->actingAs($this->eva)->putJson("/api/student/board/interests/{$interest}", ['accept' => true])->assertNotFound();
        $this->actingAs($this->ben)->putJson("/api/student/board/interests/{$interest}", ['accept' => true])->assertNotFound();
        $this->actingAs($this->ana)->putJson("/api/student/board/interests/{$interest}", ['accept' => true])->assertOk()
            ->assertJsonPath('data.interested.0.status', 'accepted');
        $this->putJson("/api/student/board/interests/{$interest}", ['accept' => false])->assertUnprocessable();

        $this->assertSame('Ben Ruiz: Ana López wants to be in touch: bulletin board', $this->mails()[1]);
        $contact = ['kind' => 'class', 'name' => 'Ana López', 'email' => 'ana@example.com', 'about' => 'Lindy hop Beginners'];
        $this->board($this->ben)->assertJson(['contacts' => [$contact]]);
        // It stays once the post is down.
        $this->actingAs($this->ana)->deleteJson("/api/student/board/{$post}")->assertNoContent();
        $this->board($this->ben)->assertJsonPath('posts', [])->assertJson(['contacts' => [$contact]]);
        $this->board($this->eva)->assertJsonPath('contacts', []);
    }

    public function test_the_address_is_in_the_email_and_never_on_a_locked_phone(): void
    {
        $phones = FakePushService::start();
        $phones->phoneOf($this->ben);
        $phones->phoneOf($this->ana, 'hers');
        app(Notices::class)->choose($this->ben, NoticeGroup::Partner, true, true);
        $post = $this->toPractise($this->ana)->json('data.id');
        $this->show($this->ben, $post);
        $this->actingAs($this->ana)->putJson('/api/student/board/interests/'.BoardInterest::query()->sole()->id, ['accept' => true])->assertOk();

        [[$asked], [$agreed]] = [$phones->shown('hers'), $phones->shown()];
        $this->assertStringStartsWith('Ben would like to practise Lindy hop Beginners with you.', $asked['body']);
        $this->assertStringStartsWith('Ana, from the bulletin board, wants to be in touch', $agreed['body']);
        $this->assertStringEndsWith('/student/board', $agreed['navigate']);
        $this->assertStringNotContainsString('ana@example.com', json_encode($agreed).Notice::query()->pluck('body'));
        $this->assertSame(['ben@example.com'], OutboxMessage::query()->where('kind', 'partner')->with('user')->get()->pluck('user.email')->all());
    }

    public function test_a_no_tells_nobody_and_stands(): void
    {
        $post = $this->forClass($this->ana)->json('data.id');
        $this->show($this->ben, $post);
        $this->actingAs($this->ana)->putJson('/api/student/board/interests/'.BoardInterest::query()->sole()->id, ['accept' => false])
            ->assertOk()->assertJsonPath('data.interested', []);

        $this->assertCount(1, $this->mails());
        $this->board($this->ben)->assertJsonPath('posts.0.interest', 'declined')->assertJsonPath('contacts', []);
        // Neither asking again nor taking it back, from a page opened before, starts it over.
        $this->actingAs($this->ben)->deleteJson("/api/student/board/{$post}/interest")->assertUnprocessable()
            ->assertJsonPath('message', 'You already have an answer about this post: it is on the board.');
        $this->show($this->ben, $post)->assertUnprocessable();
        $this->assertSame('declined', BoardInterest::query()->sole()->status->value);
        $this->assertCount(1, $this->mails());
    }

    public function test_someone_going_back_and_forth_is_announced_once(): void
    {
        $post = $this->forClass($this->ana)->json('data.id');
        $this->show($this->ben, $post);
        $this->actingAs($this->ben)->deleteJson("/api/student/board/{$post}/interest")->assertNoContent();
        $this->board($this->ana)->assertJsonPath('mine.0.interested', []);
        $this->show($this->ben, $post);
        $this->assertLessThanOrEqual(1, count($this->mails()));
        $this->board($this->ana)->assertJsonPath('mine.0.interested.0.status', 'pending');
    }

    public function test_an_email_about_someone_not_interested_any_more_does_not_leave(): void
    {
        Mail::fake();
        $post = $this->forClass($this->ana)->json('data.id');
        $this->show($this->ben, $post);
        $news = new BoardNews('interested', BoardInterest::query()->sole());
        app(Outbox::class)->add($this->ana, $news, 'partner', availableAt: now()->addMinutes(5));
        $this->assertNotNull($news->asItStands($this->ana));
        $this->actingAs($this->ana)->deleteJson("/api/student/board/{$post}");
        $this->assertNull($news->asItStands($this->ana));
        CarbonImmutable::setTestNow(now()->addMinutes(6));
        app(Outbox::class)->send();
        $this->assertSame(OutboxMessage::EXPIRED, OutboxMessage::query()->latest('id')->first()->status);
    }

    public function test_someone_who_wants_no_news_of_partners_still_sees_it_on_the_board(): void
    {
        app(Notices::class)->choose($this->ana, NoticeGroup::Partner, false, false);
        $this->show($this->ben, $this->forClass($this->ana)->json('data.id'));

        $this->assertSame([], $this->mails());
        $this->board($this->ana)->assertJsonPath('mine.0.interested.0.name', 'Ben Ruiz');
    }

    public function test_the_options_are_the_classes_with_dates_left_and_the_styles(): void
    {
        $spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();
        $this->balboa->update(['active' => false]);

        $options = $this->actingAs($this->ana)->getJson('/api/student/board/options')->assertOk()->json();
        $this->assertSame(
            [[$this->term->id, $this->lindy->id], [$spring->id, $this->lindy->id]],
            array_map(fn (array $c) => [$c['term']['id'], $c['class']['id']], $options['classes']),
        );
        $this->assertSame(['Balboa', 'Lindy hop', 'Solo jazz'], array_column($options['styles'], 'name'));
        $this->assertSame([true, true, false], array_column($options['styles'], 'partnered'));
        $this->assertSame(['Beginners'], array_column($options['styles'][1]['levels'], 'name'));
    }

    public function test_a_post_is_made_only_of_options_that_fit(): void
    {
        $this->forClass($this->ana, ['dance_class_id' => $this->solo->id])->assertUnprocessable()->assertJsonPath('message', 'Only classes with leaders and followers have partners.');
        $this->forClass($this->ana, ['term_id' => $this->makeTerm('Past', '2026-10-01', '2026-12-31')->id])->assertUnprocessable();
        $this->forClass($this->ana, ['role' => null])->assertJsonValidationErrors('role');
        $this->toPractise($this->ana, ['goals' => ['Call me on 600 111 222']])->assertJsonValidationErrors('goals.0');
        $this->toPractise($this->ana, ['weekdays' => [8]])->assertJsonValidationErrors('weekdays.0');
        $this->toPractise($this->ana, ['company' => null])->assertJsonValidationErrors('company');
        $this->toPractise($this->ana, ['company' => 'couples', 'discipline_id' => $this->solo->discipline_id, 'level_id' => null])
            ->assertJsonPath('message', 'This style is danced alone: look for a person or a group.');
        $this->toPractise($this->ana, ['role' => null])->assertJsonPath('message', 'Choose what you dance.');
        $this->toPractise($this->ana, ['level_id' => $this->balboa->level_id])->assertJsonPath('message', 'Choose a level of this style.');
        $this->assertSame(0, BoardPost::query()->count());
        // Past the limit of requests a minute.
        CarbonImmutable::setTestNow(now()->addMinutes(2));

        $this->toPractise($this->ana)->assertCreated()->assertJsonPath('data.weekdays', [1, 6])->assertJsonPath('data.times', ['evening'])
            ->assertJsonPath('data.goals', ['technique'])->assertJsonPath('data.until', '2027-03-12');
        // A style without roles goes without, and no level is any.
        $this->toPractise($this->ana, ['discipline_id' => $this->solo->discipline_id, 'level_id' => null])->assertCreated()
            ->assertJsonPath('data.role', null)->assertJsonPath('data.level', null);
    }

    public function test_someone_looks_for_a_group_or_for_other_couples_and_with_no_preference_of_day(): void
    {
        // Whatever each one dances, so the role is not asked, nor kept.
        $this->toPractise($this->ana, ['company' => 'group', 'goals' => ['choreography'], 'weekdays' => [], 'times' => []])->assertCreated()
            ->assertJsonPath('data.company', 'group')->assertJsonPath('data.role', null)
            ->assertJsonPath('data.weekdays', [])->assertJsonPath('data.times', []);
        $this->toPractise($this->ana, ['company' => 'couples', 'role' => null])->assertCreated()->assertJsonPath('data.company', 'couples');
        // One for each thing they look for in a style.
        $this->toPractise($this->ana)->assertCreated()->assertJsonPath('data.role', 'leader');
        $this->toPractise($this->ana, ['company' => 'group'])->assertUnprocessable()
            ->assertJsonPath('message', 'You already have a post like this for this style. Take it down to put up another one.');
        $this->toPractise($this->eva, ['company' => 'group', 'discipline_id' => $this->solo->discipline_id, 'level_id' => null])->assertCreated();
        $this->forClass($this->eva)->assertCreated()->assertJsonPath('data.company', null);

        // Several people can get the address of whoever looks for a group.
        $group = BoardPost::query()->where('user_id', $this->eva->id)->where('company', 'group')->sole()->id;
        $this->show($this->ana, $group)->assertNoContent();
        $this->show($this->ben, $group)->assertNoContent();
        $this->actingAs($this->eva);
        foreach (BoardInterest::query()->pluck('id') as $interest) {
            $this->putJson("/api/student/board/interests/{$interest}", ['accept' => true])->assertOk();
        }
        $this->board($this->ana)->assertJsonPath('contacts.0.name', $this->eva->name);
        $this->board($this->ben)->assertJsonPath('contacts.0.name', $this->eva->name);
    }

    public function test_nobody_fills_the_board(): void
    {
        $this->forClass($this->ana)->assertCreated();
        $this->forClass($this->ana)->assertUnprocessable()->assertJsonPath('message', 'You already have a post for this class.');
        $this->toPractise($this->ana)->assertCreated();
        $this->toPractise($this->ana, ['weekdays' => [2]])->assertUnprocessable();
        foreach (range(1, BulletinBoard::MAX_POSTS - 2) as $n) {
            BoardPost::query()->create(['user_id' => $this->ana->id, 'kind' => 'practice', 'discipline_id' => $this->makeClass("Style {$n}", weekday: 5, room: "Room {$n}")->discipline_id, 'until' => '2027-02-01']);
        }
        $this->forClass($this->ana, ['dance_class_id' => $this->balboa->id])->assertUnprocessable()->assertJsonPath('message', 'You can have 5 posts at the same time. Take one down first.');

        $this->show($this->ana, BoardPost::query()->first()->id)->assertUnprocessable()->assertJsonPath('message', 'This post is yours.');
        $this->actingAs($this->ben)->deleteJson('/api/student/board/'.BoardPost::query()->first()->id)->assertNotFound();
    }

    public function test_nobody_writes_to_the_whole_school(): void
    {
        $posts = User::factory()->count(11)->create()->map(fn (User $u) => BoardPost::query()->create([
            'user_id' => $u->id, 'kind' => 'practice', 'discipline_id' => $this->lindy->discipline_id, 'until' => '2027-02-01',
        ])->id);
        $posts->take(10)->each(fn (int $id) => $this->show($this->ben, $id)->assertNoContent());
        $this->show($this->ben, $posts->last())->assertUnprocessable()->assertJsonPath('message', 'You have shown interest in many posts today. Try again tomorrow.');
    }

    public function test_what_is_over_or_of_someone_who_left_is_not_on_the_board(): void
    {
        $post = $this->forClass($this->ana)->json('data.id');
        $this->toPractise($this->eva);
        $this->show($this->ben, $post);
        $this->actingAs($this->ana)->putJson('/api/student/board/interests/'.BoardInterest::query()->sole()->id, ['accept' => true])->assertOk();
        $this->eva->update(['active' => false]);
        $this->board($this->ben)->assertJsonCount(1, 'posts');

        $this->ana->update(['active' => false]);
        $this->board($this->ben)->assertJsonPath('posts', [])->assertJsonPath('contacts', []);
        $this->ana->update(['active' => true]);

        CarbonImmutable::setTestNow('2027-03-01 10:00:00');
        $this->board($this->ben)->assertJsonPath('posts', [])->assertJsonCount(1, 'contacts');
        $this->assertSame(0, BulletinBoard::prune());
        // A month later it is deleted, with the address it gave. Eva's is up until 12 March.
        CarbonImmutable::setTestNow('2027-04-02 10:00:00');
        $this->assertSame(1, BulletinBoard::prune());
        $this->assertSame([1, 0], [BoardPost::query()->count(), BoardInterest::query()->count()]);
    }

    public function test_a_school_can_do_without_the_board(): void
    {
        $this->actingAs($this->ana)->getJson('/api/session')->assertJsonPath('school.bulletin_board', true);
        $this->actingAs($this->manager)->putJson('/api/manager/settings', ['bulletin_board_enabled' => false])->assertOk()->assertJsonPath('bulletin_board_enabled', false);

        $this->getJson('/api/session')->assertJsonPath('school.bulletin_board', false);
        $this->actingAs($this->ana)->getJson('/api/student/board')->assertForbidden()
            ->assertExactJson(['message' => 'This school does not use the bulletin board.', 'switched_off' => true]);
        $this->forClass($this->ana)->assertForbidden();
        $this->assertFalse(Setting::current()->bulletin_board_enabled);
    }

    public function test_managers_and_teachers_have_no_board(): void
    {
        $this->actingAs($this->manager)->getJson('/api/student/board')->assertForbidden();
        $this->actingAs(User::factory()->teacher()->create())->getJson('/api/student/board')->assertForbidden();
    }

    public function test_deleting_a_persons_data_takes_them_off_the_board(): void
    {
        $this->show($this->ben, $this->forClass($this->ana)->json('data.id'));
        $this->show($this->ana, $this->toPractise($this->eva)->json('data.id'));
        $this->ana->update(['active' => false]);

        $this->assertTrue(app(ErasePerson::class)->erase($this->ana));
        $this->assertSame([$this->eva->id], BoardPost::query()->pluck('user_id')->all());
        $this->assertSame(0, BoardInterest::query()->count());
        // Eva was told that Ana is interested.
        $this->assertStringNotContainsString('Ana', Notice::query()->where('user_id', $this->eva->id)->sole()->body);
    }

    public function test_interest_in_a_post_taken_down_meanwhile_is_refused(): void
    {
        $post = BoardPost::query()->findOrFail($this->forClass($this->ana)->json('data.id'));
        $this->someoneElseFirst('board_posts', fn () => app(BulletinBoard::class)->takeDown($post, $this->ana));

        $this->show($this->ben, $post->id)->assertUnprocessable()->assertJsonPath('message', 'This post is no longer on the board.');
    }

    public function test_two_taps_leave_one_post(): void
    {
        $this->actingAs($this->ana);
        $this->someoneElseFirst('users', fn () => app(BulletinBoard::class)->post($this->ana, BoardKind::ClassTogether, [
            'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'follower',
        ]));

        $this->forClass($this->ana)->assertUnprocessable()->assertJsonPath('message', 'You already have a post for this class.');
    }

    public function test_someone_who_changed_their_mind_meanwhile_does_not_get_the_address(): void
    {
        $post = BoardPost::query()->findOrFail($this->forClass($this->ana)->json('data.id'));
        $this->show($this->ben, $post->id);
        $interest = BoardInterest::query()->sole();
        $this->someoneElseFirst('board_interests', fn () => app(BulletinBoard::class)->notInterested($post, $this->ben));

        $this->actingAs($this->ana)->putJson("/api/student/board/interests/{$interest->id}", ['accept' => true])
            ->assertUnprocessable()->assertJsonPath('message', 'This person is no longer waiting for your answer. Reload the page.');
        $this->assertCount(1, $this->mails());
    }

    public function test_whoever_got_a_yes_just_then_is_told_instead_of_taking_it_back(): void
    {
        $post = $this->forClass($this->ana)->json('data.id');
        $this->show($this->ben, $post);
        $this->someoneElseFirst('board_interests', fn () => BoardInterest::query()->update(['status' => 'accepted']));
        $this->actingAs($this->ben)->deleteJson("/api/student/board/{$post}/interest")->assertUnprocessable()
            ->assertJsonPath('message', 'You already have an answer about this post: it is on the board.');
    }

    /** Ben's interest in Ana's post, with her yes. */
    private function yes(): BoardInterest
    {
        $this->show($this->ben, $this->forClass($this->ana)->json('data.id'));
        $interest = BoardInterest::query()->sole();
        $this->actingAs($this->ana)->putJson("/api/student/board/interests/{$interest->id}", ['accept' => true])->assertOk();

        return $interest;
    }

    public function test_an_email_with_an_address_the_board_no_longer_shows_does_not_leave(): void
    {
        $news = new BoardNews('accepted', $this->yes());
        $body = fn () => $news->asItStands($this->ben)?->render();
        $this->ana->update(['name' => 'Ana Gil', 'email' => 'new@example.com']);
        $this->assertStringContainsString('new@example.com', (string) $body());
        $this->assertStringContainsString('Ana Gil', (string) $body());

        $this->ana->update(['active' => false]);
        $this->assertNull($body());
        $this->ana->update(['active' => true]);
        $this->assertNotNull($body());
        Setting::current()->update(['bulletin_board_enabled' => false]);
        $this->assertNull($body());
    }

    public function test_nobody_hears_of_someone_interested_who_left(): void
    {
        $this->show($this->ben, $this->forClass($this->ana)->json('data.id'));
        $news = new BoardNews('interested', BoardInterest::query()->sole());
        $this->assertNotNull($news->asItStands($this->ana));
        $this->ben->update(['active' => false]);
        $this->assertNull($news->asItStands($this->ana));
        $this->ben->update(['active' => true]);
        // Nor of a post that the board no longer shows, where they could not answer.
        $this->lindy->update(['active' => false]);
        $this->assertNull($news->asItStands($this->ana));
    }

    public function test_a_surname_does_not_show_however_the_name_is_written(): void
    {
        $this->forClass($this->ana);
        foreach (["Ana\u{00a0}López", 'López García, Ana', "Ana\u{2003}López", 'Ana'] as $name) {
            $this->ana->update(['name' => $name]);
            $this->board($this->ben)->assertJsonPath('posts.0.name', 'Ana');
        }
    }

    public function test_a_post_for_a_class_follows_the_last_day_of_its_term(): void
    {
        $this->forClass($this->ana);
        $this->toPractise($this->ana);
        $this->actingAs($this->manager)->putJson("/api/manager/terms/{$this->term->id}", ['ends_on' => '2027-03-31', 'confirm' => true])->assertOk();
        $this->assertSame(['2027-03-31', '2027-03-12'], BoardPost::query()->orderBy('id')->get()->map(fn (BoardPost $p) => $p->until->toDateString())->all());
    }

    public function test_a_style_closed_or_a_level_deleted_leaves_the_addresses_given(): void
    {
        $level = $this->lindy->discipline->levels()->create(['name' => 'Experts', 'position' => 9]);
        $post = $this->toPractise($this->ana, ['level_id' => $level->id])->assertCreated()->json('data.id');
        $this->show($this->ben, $post);
        $this->actingAs($this->ana)->putJson('/api/student/board/interests/'.BoardInterest::query()->sole()->id, ['accept' => true])->assertOk();

        $this->actingAs($this->manager)->deleteJson("/api/manager/levels/{$level->id}")->assertNoContent();
        $this->board($this->ben)->assertJsonPath('posts.0.level', null)->assertJsonPath('contacts.0.email', 'ana@example.com');
        $this->lindy->discipline->update(['active' => false]);
        $this->board($this->ben)->assertJsonPath('posts', [])->assertJsonPath('contacts.0.email', 'ana@example.com');
    }
}
