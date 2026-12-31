<?php

namespace App\Support\Partners;

use App\Enums\BoardCompany;
use App\Enums\BoardInterestStatus as Status;
use App\Enums\BoardKind;
use App\Enums\SessionStatus;
use App\Models\BoardInterest;
use App\Models\BoardPost;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Level;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\TermTimes;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

/**
 * The bulletin board, where students look for someone to enrol in a class with,
 * or for a person, a group or other couples to practise with. Nobody writes anything, so there is nothing to watch over:
 * a post is made of options, and shows only a first name. Someone interested
 * says so; whoever posted is asked whether they want to be in touch with
 * that person, and only their yes gives the other one their email address.
 */
class BulletinBoard
{
    /** Posts a student can have up at the same time. */
    public const MAX_POSTS = 5;

    /** Days a post to practise stays up. One for a class does until its term ends. */
    public const PRACTICE_DAYS = 60;

    /** Posts a student can show interest in, in a day. */
    private const DAILY = 10;

    /** Days a post is kept after its last one, with the addresses it gave. */
    private const KEEP_DAYS = 30;

    /** The most the page shows, the newest. */
    private const SHOWN = 200;

    /** What a post is shown with. */
    public const WITH = ['user', 'term', 'discipline', 'level', 'danceClass.discipline', 'danceClass.level', 'danceClass.room', 'danceClass.scheduleChange.room', 'danceClass.teachers'];

    /** What the news about someone interested says. */
    public const INTEREST_WITH = ['user', 'post.user', 'post.term', 'post.discipline', 'post.level', 'post.danceClass.discipline', 'post.danceClass.level'];

    public function __construct(private readonly SchoolClock $clock, private readonly BoardNotices $notices) {}

    public static function enabled(): bool
    {
        return (bool) (Setting::loaded()->bulletin_board_enabled ?? true);
    }

    /** @return Collection<int, BoardPost> the other students' posts, the newest first, with this one's interest in each */
    public function others(User $student): Collection
    {
        return $this->up()->with(['interests' => fn ($q) => $q->where('user_id', $student->id)])
            ->where('user_id', '!=', $student->id)->limit(self::SHOWN)->get()->toBase();
    }

    /** @return Collection<int, BoardPost> their own, with who is interested and still a student here */
    public function own(User $student): Collection
    {
        return $this->up()->with(['interests' => fn ($q) => $q->whereHas('user', fn ($u) => $u->where('active', true)), 'interests.user'])
            ->where('user_id', $student->id)->get()->toBase();
    }

    /** @return Collection<int, BoardInterest> the posts whose student said yes to this one, down or not, the last yes first */
    public function contacts(User $student): Collection
    {
        return BoardInterest::query()->with(array_map(fn (string $with) => 'post.'.$with, self::WITH))
            ->where('user_id', $student->id)->where('status', Status::Accepted)
            ->whereHas('post.user', fn ($q) => $q->where('active', true))
            ->latest('updated_at')->latest('id')->get()->toBase();
    }

    /**
     * The classes with partners that still have dates, term by term, by the weekday and time they have there.
     *
     * @return Collection<int, array{term: Term, class: DanceClass}>
     */
    public function classes(): Collection
    {
        $pairs = $this->datesLeft()->select('dance_class_id', 'term_id')->distinct()->toBase()->get();
        $classes = DanceClass::query()->with(['discipline', 'level', 'room', 'scheduleChange.room', 'teachers'])->where('active', true)
            ->whereHas('discipline', fn ($q) => $q->where('partnered', true))
            ->whereIn('id', $pairs->pluck('dance_class_id'))->orderBy('id')->get()->toBase();
        $times = app(TermTimes::class);

        return Term::query()->whereIn('id', $pairs->pluck('term_id'))->orderBy('starts_on')->get()->toBase()
            ->flatMap(function (Term $term) use ($classes, $pairs, $times) {
                $ids = $pairs->where('term_id', $term->id)->pluck('dance_class_id');

                return $classes->whereIn('id', $ids)->sortBy(fn (DanceClass $class) => $times->slot($class, $term))
                    ->map(fn (DanceClass $class) => ['term' => $term, 'class' => $class])->values();
            });
    }

    /** @return Collection<int, Discipline> the styles to practise, with their levels */
    public function styles(): Collection
    {
        return Discipline::query()->with('levels')->where('active', true)->orderBy('name')->get()->toBase();
    }

    /** @param  array<string, mixed>  $data  what the form sends, checked */
    public function post(User $student, BoardKind $kind, array $data): BoardPost
    {
        $about = $kind === BoardKind::ClassTogether ? $this->classPost($data) : $this->practicePost($data);

        return DB::transaction(function () use ($student, $kind, $about) {
            // One at a time per student, so two taps do not leave two posts.
            User::lock($student->id);
            $mine = $this->up()->where('user_id', $student->id)->get();
            abort_if($mine->contains(fn (BoardPost $p) => $p->kind === $kind && ($kind === BoardKind::ClassTogether
                ? $p->dance_class_id === $about['dance_class_id'] && $p->term_id === $about['term_id']
                : $p->discipline_id === $about['discipline_id'] && $p->company === $about['company'])), 422, __("board.already_posted_{$kind->value}"));
            abort_if($mine->count() >= self::MAX_POSTS, 422, __('board.too_many_posts', ['max' => self::MAX_POSTS]));

            return BoardPost::query()->create(['user_id' => $student->id, 'kind' => $kind] + $about)->load([...self::WITH, 'interests']);
        }, attempts: 3);
    }

    /** They found someone, or changed their mind. Those they said yes to keep their address. */
    public function takeDown(BoardPost $post, User $student): void
    {
        abort_unless($post->user_id === $student->id, 404);
        DB::transaction(fn () => BoardPost::query()->whereKey($post->id)->whereNull('closed_at')->update(['closed_at' => CarbonImmutable::now()]), attempts: 3);
    }

    /** This student would like to be in touch with whoever posted. */
    public function interested(BoardPost $post, User $student): void
    {
        abort_if($post->user_id === $student->id, 422, __('board.own_post'));
        $interest = DB::transaction(function () use ($post, $student) {
            User::lock($student->id);
            $post = $this->hold($post);
            $before = BoardInterest::query()->where('board_post_id', $post->id)->where('user_id', $student->id)->first();
            abort_if($before !== null && $before->status !== Status::Pending, 422, __('board.answered'));
            // A second tap changes nothing.
            if ($before) {
                return null;
            }
            abort_unless(RateLimiter::attempt('board-interest|'.$student->id, self::DAILY, fn () => true, 86400), 422, __('board.too_many_interests'));

            return BoardInterest::query()->create(['board_post_id' => $post->id, 'user_id' => $student->id]);
        }, attempts: 3);
        if ($interest) {
            $this->notices->interested($interest->load(['user', 'post' => fn ($q) => $q->with(self::WITH)]));
        }
    }

    /** Not any more, while nobody has answered: a yes gave them an address already, which they are told. */
    public function notInterested(BoardPost $post, User $student): void
    {
        $gone = DB::transaction(function () use ($post, $student) {
            $interest = BoardInterest::query()->where('board_post_id', $post->id)->where('user_id', $student->id)
                ->lockForUpdate()->first();
            abort_if($interest !== null && $interest->status !== Status::Pending, 422, __('board.answered'));
            $interest?->delete();

            return $interest;
        }, attempts: 3);
        if ($gone) {
            $this->notices->notInterested($gone);
        }
    }

    /** Whether whoever posted wants to be in touch with someone interested. A yes gives that person their email address, and stands. */
    public function answer(BoardInterest $interest, User $student, bool $accept): BoardPost
    {
        // As if it did not exist, for anyone but the one who posted.
        abort_unless($interest->post->user_id === $student->id, 404);
        DB::transaction(function () use ($interest, $accept) {
            $this->hold($interest->post);
            $now = BoardInterest::query()->whereKey($interest->id)->lockForUpdate()->first();
            abort_unless($now?->status === Status::Pending && $now->user->active, 422, __('board.not_waiting'));
            $now->update(['status' => $accept ? Status::Accepted : Status::Declined]);
        }, attempts: 3);
        if ($accept) {
            $this->notices->accepted($interest->refresh()->load(['user', 'post' => fn ($q) => $q->with(self::WITH)]));
        }

        return $this->own($student)->firstOrFail(fn (BoardPost $p) => $p->id === $interest->board_post_id);
    }

    /** Deletes the posts over for a month, and who was interested in them. */
    public static function prune(): int
    {
        $day = CarbonImmutable::now()->subDays(self::KEEP_DAYS);

        return BoardPost::query()->where('until', '<', $day->toDateString())->orWhere('closed_at', '<', $day)->delete();
    }

    /** The posts for the classes of a term go with it when its last day changes. */
    public static function followTerm(Term $term): void
    {
        BoardPost::query()->where('term_id', $term->id)->update(['until' => $term->ends_on->toDateString()]);
    }

    /** A level that is deleted takes no posts with it, nor the addresses they gave: they are for any level then. */
    public static function forgetLevel(Level $level): void
    {
        BoardPost::query()->where('level_id', $level->id)->update(['level_id' => null]);
    }

    /** The post, held until the transaction ends, if it is still on the board: it may have been taken down since the page was opened. */
    private function hold(BoardPost $post): BoardPost
    {
        $now = BoardPost::query()->whereKey($post->id)->lockForUpdate()->first();
        abort_unless($now !== null && $this->up()->whereKey($now->id)->exists(), 422, __('board.gone'));

        return $now;
    }

    /**
     * What is on the board today, of students who are still here.
     *
     * @return Builder<BoardPost>
     */
    private function up(): Builder
    {
        return BoardPost::query()->with(self::WITH)->whereNull('closed_at')
            ->where('until', '>=', $this->clock->today()->toDateString())
            ->whereHas('user', fn ($q) => $q->where('active', true))
            ->where(fn ($q) => $q->whereNull('dance_class_id')->orWhereHas('danceClass', fn ($c) => $c->where('active', true)))
            ->where(fn ($q) => $q->whereNull('discipline_id')->orWhereHas('discipline', fn ($d) => $d->where('active', true)))
            ->latest('id');
    }

    /** Does the board still show this post? */
    public function shows(int $post): bool
    {
        return $this->up()->whereKey($post)->exists();
    }

    /** @return Builder<ClassSession> the dates to come */
    private function datesLeft(): Builder
    {
        return ClassSession::query()->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())->whereNotNull('term_id');
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function classPost(array $data): array
    {
        $class = DanceClass::query()->with('discipline')->findOrFail((int) $data['dance_class_id']);
        $term = Term::query()->findOrFail((int) $data['term_id']);
        abort_unless($class->discipline->partnered, 422, __('couples.not_partnered'));
        abort_unless($class->active && $this->datesLeft()->where('dance_class_id', $class->id)->where('term_id', $term->id)->exists(), 422, __('couples.no_dates_left'));

        return ['dance_class_id' => $class->id, 'term_id' => $term->id, 'role' => $data['role'], 'until' => $term->ends_on];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function practicePost(array $data): array
    {
        $style = Discipline::query()->with('levels')->where('active', true)->findOrFail((int) $data['discipline_id']);
        $level = isset($data['level_id']) ? $style->levels->firstWhere('id', (int) $data['level_id']) : null;
        abort_if(isset($data['level_id']) && $level === null, 422, __('board.other_level'));
        $company = BoardCompany::from($data['company']);
        abort_if($company === BoardCompany::Couples && ! $style->partnered, 422, __('board.no_couples'));
        // Only one person has to dance the other role.
        $hasRole = $style->partnered && $company === BoardCompany::Person;
        abort_if($hasRole && empty($data['role']), 422, __('board.role_needed'));
        $days = array_map(intval(...), $data['weekdays'] ?? []);
        sort($days);

        return [
            'discipline_id' => $style->id,
            'level_id' => $level?->id,
            'company' => $company,
            'role' => $hasRole ? $data['role'] : null,
            'weekdays' => $days,
            'times' => $data['times'] ?? [],
            'goals' => $data['goals'] ?? [],
            'until' => $this->clock->today()->addDays(self::PRACTICE_DAYS),
        ];
    }
}
