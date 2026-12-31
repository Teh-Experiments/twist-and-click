<?php

namespace App\Support\Push;

use App\Enums\NoticeGroup;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\User;
use App\Support\Mail\MailText;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Support\Traits\Localizable;

/**
 * News for one person, sent the way they chose for that kind of news: to
 * their phone, by email or both. Whoever has turned notifications on nowhere
 * gets the email, as always. What it says stays a month in the app's Notices
 * page, whichever way it went.
 */
class Notices
{
    use Localizable;

    public const KEEP_DAYS = 30;

    public function __construct(private readonly PushQueue $phones, private readonly Outbox $outbox) {}

    /** @return array{push: bool, email: bool} what they chose, or how it starts */
    public static function choice(User $user, NoticeGroup $group): array
    {
        $chosen = $user->notice_choices[$group->value] ?? null;
        $usual = $group->usual();

        return ['push' => (bool) ($chosen['push'] ?? $usual['push']), 'email' => (bool) ($chosen['email'] ?? $usual['email'])];
    }

    /** @return array{push: bool, email: bool} the ways this person can be told now; neither when they chose not to be */
    public static function ways(User $user, NoticeGroup $group): array
    {
        $choice = self::choice($user, $group);
        $push = $choice['push'] && PushDevices::enabled() && $user->pushDevices->isNotEmpty();

        return ['push' => $push, 'email' => $choice['email'] || ($choice['push'] && ! $push)];
    }

    /** Whether they want to hear about this at all. */
    public static function wants(User $user, NoticeGroup $group): bool
    {
        return in_array(true, self::choice($user, $group), true);
    }

    public function choose(User $user, NoticeGroup $group, bool $push, bool $email): void
    {
        $user->notice_choices = [$group->value => ['push' => $push, 'email' => $email]] + ($user->notice_choices ?? []);
        $user->save();
    }

    /**
     * Before news for many people inside one transaction. Each notice saved
     * holds its person's row, in the order they are told; someone else who
     * holds the same people by id (a term being renewed) and this would keep
     * stopping each other.
     *
     * @param  Collection<int, User>  ...$people
     */
    public static function hold(Collection ...$people): void
    {
        User::lock(...collect($people)->flatMap(fn (Collection $some) => $some->pluck('id'))->unique()->values()->all());
    }

    /** Null when they chose not to be told about these. */
    public function tell(User $user, Mailable&GoesToPhones $message, ?CarbonInterface $expiresAt = null, ?CarbonInterface $availableAt = null): ?Notice
    {
        $ways = self::ways($user, $message::noticeGroup());
        if (! $ways['push'] && ! $ways['email']) {
            return null;
        }
        $says = $this->withLocale(SchoolMail::localeOf($user), fn () => $message->toPush());
        // The list before the emails: with a slow one, a notification must not open an empty page.
        $notice = Notice::query()->create([
            'user_id' => $user->id,
            'group' => $message::noticeGroup(),
            'title' => Str::limit(MailText::line($says->title), 250),
            'body' => MailText::line($says->body),
            'lines' => $says->lines === [] ? null : $says->lines,
            'note' => $says->note,
            'path' => $says->path,
            'available_at' => $availableAt ?? CarbonImmutable::now(),
        ]);
        $notice->update([
            'push_message_id' => $ways['push'] ? $this->phones->add($user, $message, $ways['email'], $expiresAt, $availableAt)->id : null,
            'outbox_message_id' => $ways['email'] ? $this->outbox->add($user, $message, $message::noticeKind(), $expiresAt, $availableAt)->id : null,
        ]);

        return $notice;
    }

    /** Whether it goes to their phone, or by email from a school that has an email account. */
    public static function leaves(?Notice $notice): bool
    {
        return $notice !== null && ($notice->push_message_id !== null || ($notice->outbox_message_id !== null && SchoolMail::configured()));
    }

    /** Takes back something they have not been told yet. False when it has left, or may be leaving now. */
    public function takeBack(int $id): bool
    {
        $notice = Notice::query()->find($id);
        if ($notice === null
            || ($notice->push_message_id !== null && ! $this->phones->takeBack($notice->push_message_id))
            || ($notice->outbox_message_id !== null && ! $this->outbox->takeBack($notice->outbox_message_id))) {
            return false;
        }
        $notice->delete();

        return true;
    }

    /**
     * Its turn came with nothing left to say: a class put back on, a request
     * taken back. With neither way left that told them, or will, the Notices
     * page doesn't say it either (told()).
     *
     * @param  'push_message_id'|'outbox_message_id'  $way
     */
    public static function dropped(string $way, int $messageId): void
    {
        Notice::query()->where($way, $messageId)->update([$way => null]);
    }

    /** @return Builder<Notice> what this person was told, or is being told */
    public static function told(User $user): Builder
    {
        return Notice::query()->where('user_id', $user->id)
            ->where(fn (Builder $q) => $q->whereNotNull('push_message_id')->orWhereNotNull('outbox_message_id'));
    }

    /**
     * Whether it got to them, or still may: false for one that had nothing
     * left to say when its turn came, or for an email that will not have.
     */
    public static function reached(int $id): bool
    {
        $notice = Notice::query()->find($id);
        if ($notice === null || $notice->push_message_id !== null) {
            return true;
        }

        return $notice->outbox_message_id !== null
            && OutboxMessage::query()->whereKey($notice->outbox_message_id)->whereIn('status', [OutboxMessage::WAITING, OutboxMessage::EXPIRED])->doesntExist();
    }

    public static function prune(): int
    {
        return Notice::query()->where('created_at', '<', CarbonImmutable::now()->subDays(self::KEEP_DAYS))->delete();
    }
}
