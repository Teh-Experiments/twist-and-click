<?php

namespace App\Support\Push;

use App\Models\Notice;
use App\Models\PushDevice;
use App\Models\PushMessage;
use App\Models\User;
use App\Support\Mail\Outbox;
use App\Support\Mail\SchoolMail;
use App\Support\Mail\SealedMessage;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Traits\Localizable;
use Throwable;

use function Illuminate\Support\defer;

/**
 * Notifications waiting to leave. As with the emails (Outbox), they leave
 * right after the request that wrote them, and the scheduled task sends what
 * is left; the email limits don't count them. When none of someone's devices
 * can be reached, the same news goes by email.
 */
class PushQueue
{
    use Localizable;

    /** While they are being sent, nobody else starts, for this long at most. */
    private const LOCK_SECONDS = 180;

    /** No new batch starts after this. */
    private const WORK_SECONDS = 60;

    private const BATCH = 50;

    /** Minutes to wait before each new try; after the last one it goes by email. */
    private const RETRY_MINUTES = [1, 5];

    /** How long a service keeps a notification for a device that is off, when the news has no end of its own. */
    private const KEEP_SECONDS = 86400;

    private bool $deferred = false;

    public function __construct(private readonly PushClient $client, private readonly Outbox $outbox) {}

    /** @param  bool  $emailed  the same news leaves by email too */
    public function add(User $user, Mailable&GoesToPhones $message, bool $emailed, ?CarbonInterface $expiresAt = null, ?CarbonInterface $availableAt = null): PushMessage
    {
        $row = PushMessage::query()->create([
            'user_id' => $user->id,
            'kind' => $message::noticeKind(),
            'payload' => SealedMessage::seal($message),
            'emailed' => $emailed,
            'available_at' => $availableAt ?? CarbonImmutable::now(),
            'expires_at' => $expiresAt,
        ]);
        $this->soon();

        return $row;
    }

    /** Deletes one that no device has taken yet. False when it has left, or may be leaving now. */
    public function takeBack(int $id): bool
    {
        $lock = Cache::lock('push:sending', 30);
        if (! $lock->get()) {
            return false;
        }
        try {
            return PushMessage::query()->whereKey($id)->delete() > 0;
        } finally {
            $lock->release();
        }
    }

    /** Right after the response, so they need no scheduled task. */
    private function soon(): void
    {
        if ($this->deferred) {
            return;
        }
        $this->deferred = true;
        defer(function () {
            $this->deferred = false;
            $this->safely();
        })->always();
    }

    /** Without a scheduled task, while people use the app: the ones that had to wait. */
    public function sendIfDue(): void
    {
        if (Cache::add('push:lottery', true, 60) && PushMessage::query()->exists()) {
            defer(fn () => $this->safely());
        }
    }

    /** Sends the ones that are due. Returns how many people got theirs. */
    public function send(): int
    {
        $lock = Cache::lock('push:sending', self::LOCK_SECONDS);
        if (! $lock->get()) {
            return 0;
        }
        try {
            $sent = 0;
            $started = CarbonImmutable::now();
            while ($started->diffInSeconds(CarbonImmutable::now()) < self::WORK_SECONDS) {
                $now = CarbonImmutable::now();
                PushMessage::query()->where('expires_at', '<=', $now)->delete();
                $batch = PushMessage::query()->with('user.pushDevices')->where('available_at', '<=', $now)->orderBy('id')->limit(self::BATCH)->get();
                if ($batch->isEmpty()) {
                    break;
                }
                $sent += $this->sendBatch($batch);
            }

            return $sent;
        } finally {
            $lock->release();
        }
    }

    /** @param  Collection<int, PushMessage>  $batch */
    private function sendBatch(Collection $batch): int
    {
        $news = [];
        $all = [];
        foreach ($batch as $row) {
            try {
                $message = SealedMessage::open($row->payload, $row->user);
                if ($message instanceof GoesToPhones && $message instanceof Mailable) {
                    $all += $this->notifications($row, $message);
                    $news[$row->id] = $message;

                    continue;
                }
                // Nothing left to say, as when the class was deleted.
                Notices::dropped('push_message_id', $row->id);
            } catch (Throwable $e) {
                // One that cannot be read must not hold the rest for ever.
                report($e);
            }
            $row->delete();
        }
        $how = $this->client->send($all);

        $sent = 0;
        foreach ($batch->whereIn('id', array_keys($news)) as $row) {
            $mine = array_filter($how, fn (string $key) => str_starts_with($key, $row->id.'-'), ARRAY_FILTER_USE_KEY);
            if (in_array('sent', $mine, true)) {
                $row->delete();
                $sent++;
            } elseif (in_array('failed', $mine, true) && $row->attempts < count(self::RETRY_MINUTES)) {
                $row->update(['attempts' => $row->attempts + 1, 'available_at' => CarbonImmutable::now()->addMinutes(self::RETRY_MINUTES[$row->attempts])]);
            } else {
                $this->emailInstead($row, $news[$row->id]);
            }
        }

        return $sent;
    }

    /** @return array<string, array{device: PushDevice, payload: string, ttl: int}> one for each of the person's devices */
    private function notifications(PushMessage $row, GoesToPhones $message): array
    {
        if (! PushDevices::enabled()) {
            return [];
        }
        $payload = $this->payload($row->user, fn () => $message->toPush());
        $ttl = $row->expires_at ? max(1, (int) CarbonImmutable::now()->diffInSeconds($row->expires_at)) : self::KEEP_SECONDS;

        return $row->user->pushDevices->mapWithKeys(fn (PushDevice $d) => [
            $row->id.'-'.$d->id => ['device' => $d, 'payload' => $payload, 'ttl' => min($ttl, self::KEEP_SECONDS * 28)],
        ])->all();
    }

    private function emailInstead(PushMessage $row, Mailable $message): void
    {
        $row->delete();
        if ($row->emailed) {
            // The email is the only way left: the Notices page goes by that one.
            Notices::dropped('push_message_id', $row->id);
        } elseif (SchoolMail::configured()) {
            $email = $this->outbox->add($row->user, $message, $row->kind, $row->expires_at);
            Notice::query()->where('push_message_id', $row->id)->update(['push_message_id' => null, 'outbox_message_id' => $email->id]);
        }
    }

    /** One to each of the person's devices now, to see that they arrive. Returns how many took it. */
    public function test(User $user): int
    {
        $payload = $this->payload($user, fn () => new PushText(__('push.test_title'), __('push.test_body'), 'profile'));

        return count(array_keys($this->client->send($user->pushDevices()->get()->mapWithKeys(fn (PushDevice $d) => [
            'test-'.$d->id => ['device' => $d, 'payload' => $payload, 'ttl' => 600],
        ])->all()), 'sent', true));
    }

    /** @param  callable(): PushText  $text */
    private function payload(User $user, callable $text): string
    {
        $locale = SchoolMail::localeOf($user);

        return $this->withLocale($locale, fn () => $text()->payload($locale));
    }

    private function safely(): void
    {
        try {
            $this->send();
        } catch (Throwable $e) {
            report($e);
        }
    }
}
