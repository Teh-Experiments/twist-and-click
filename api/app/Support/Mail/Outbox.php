<?php

namespace App\Support\Mail;

use App\Models\OutboxMessage;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Support\Traits\Localizable;
use Throwable;

/**
 * The email outbox. Emails to many people are stored first and sent in small
 * batches: right after the request that wrote them, then by the scheduled
 * task (or, without one, while people use the app). Never more per hour or
 * per day than the school's limits, which keeps the email provider from
 * blocking the account; when it says that its own limit is reached, the rest
 * wait (SendingLimits). A failed email is tried again a few times, later each
 * time.
 */
class Outbox
{
    use Localizable;

    /** Emails sent right after the request that wrote them; the rest wait for the next run. */
    public const SOON = 10;

    /** Sent before any other, out of a part of the limits kept for them, and tried even in a pause: someone is waiting at the login page. */
    private const URGENT = ['password_reset', 'security'];

    /** Sent after the rest: students cause these themselves. */
    private const LAST = ['partner'];

    /** While a batch is being sent, no other starts, for this long at most. */
    private const LOCK_SECONDS = 300;

    /** One email can take this long (the email server's time limit), so none starts any later. */
    private const SLOWEST_SECONDS = 90;

    /** Minutes to wait before each new try. */
    private const RETRY_MINUTES = [1, 5, 15, 60];

    private bool $deferred = false;

    public function __construct(private readonly SendingLimits $limits) {}

    /** Stores an email for one person, in their language (or the school's), and sends it soon, or from $availableAt. */
    public function add(User $user, Mailable|Notification $message, string $kind, ?CarbonInterface $expiresAt = null, ?CarbonInterface $availableAt = null): OutboxMessage
    {
        $row = OutboxMessage::query()->create([
            'user_id' => $user->id,
            'kind' => $kind,
            'subject' => Str::limit($this->subject($user, $message), 250),
            'payload' => self::seal($message),
            'available_at' => $availableAt ?? CarbonImmutable::now(),
            'expires_at' => $expiresAt,
        ]);
        $this->soon();

        return $row;
    }

    /** Notes an email that left on its own, without waiting here: the provider counts it too. */
    public function sentAlone(User $user, Mailable|Notification $message, string $kind): void
    {
        OutboxMessage::query()->create([
            'user_id' => $user->id,
            'kind' => $kind,
            'subject' => Str::limit($this->subject($user, $message), 250),
            'payload' => '',
            'status' => OutboxMessage::SENT,
            'attempts' => 1,
            'available_at' => CarbonImmutable::now(),
            'sent_at' => CarbonImmutable::now(),
        ]);
    }

    /** Deletes an email that never reached the person: still waiting, or expired. False when it has left, or may be leaving now. */
    public function takeBack(int $id): bool
    {
        $lock = Cache::lock('outbox:sending', 30);
        if (! $lock->get()) {
            return false;
        }
        try {
            return OutboxMessage::query()->whereIn('status', [OutboxMessage::WAITING, OutboxMessage::EXPIRED])->whereKey($id)->delete() > 0;
        } finally {
            $lock->release();
        }
    }

    /** Sends a first batch after the response, so a few emails need no scheduled task. */
    public function soon(): void
    {
        if ($this->deferred) {
            return;
        }
        $this->deferred = true;
        defer(function () {
            $this->deferred = false;
            $this->safely(fn () => $this->send(self::SOON));
        })->always(); // also after an answer that refuses: a wrong code, say, that blocks an account
    }

    /**
     * Without a scheduled task, while people use the app: at most once a
     * minute, and only when emails are waiting.
     */
    public function sendIfDue(): void
    {
        if (Cache::add('outbox:lottery', true, 60) && OutboxMessage::query()->waiting()->exists()) {
            defer(fn () => $this->safely(fn () => $this->send()));
        }
    }

    /**
     * Sends the waiting emails that are due, at most $max and never past the
     * school's limits. Returns how many were sent.
     */
    public function send(int $max = 30): int
    {
        $lock = Cache::lock('outbox:sending', self::LOCK_SECONDS);
        if (! $lock->get()) {
            return 0;
        }

        try {
            $now = CarbonImmutable::now();
            OutboxMessage::query()->waiting()->where('expires_at', '<=', $now)->update(['status' => OutboxMessage::EXPIRED, 'payload' => '']);
            $batch = $this->nextBatch($max, $now);
            if ($batch->isEmpty()) {
                return 0;
            }
            SchoolMail::apply();
            $sent = 0;
            foreach ($batch as $message) {
                // With a slow email server the lock would run out, and the next run send the same ones again.
                if ($now->diffInSeconds(CarbonImmutable::now()) > self::LOCK_SECONDS - self::SLOWEST_SECONDS) {
                    break;
                }
                if ($this->deliver($message)) {
                    $sent++;
                } elseif ($this->limits->pausedUntil()) {
                    break;
                }
            }

            return $sent;
        } finally {
            $lock->release();
        }
    }

    /** @return Collection<int, OutboxMessage> the ones that are due and fit in the limits, the most urgent first */
    private function nextBatch(int $max, CarbonImmutable $now): Collection
    {
        $due = fn () => OutboxMessage::query()->waiting()->with('user')->where('available_at', '<=', $now)->orderBy('id');
        $urgent = $due()->whereIn('kind', self::URGENT)->limit(min($max, $this->limits->room()))->get();
        // The rest leave a few emails of each limit free for the urgent ones.
        $left = min($max - $urgent->count(), $this->limits->room(keepSome: true, urgent: $urgent->count()));
        if ($left <= 0 || $this->limits->pausedUntil()) {
            return $urgent;
        }
        $others = $due()->whereNotIn('kind', self::URGENT)
            ->reorder()->orderByRaw('case when kind in ('.implode(', ', array_fill(0, count(self::LAST), '?')).') then 1 else 0 end', self::LAST)->orderBy('id')
            ->limit($left)->get();

        return $urgent->concat($others);
    }

    /** Ends a pause and puts failed emails back in the queue. Returns how many. */
    public function retryFailed(): int
    {
        $this->limits->resume();
        $count = OutboxMessage::query()->where('status', OutboxMessage::FAILED)->update([
            'status' => OutboxMessage::WAITING, 'attempts' => 0, 'available_at' => CarbonImmutable::now(),
        ]);
        $this->soon();

        return $count;
    }

    /** Sent emails are kept a month, for the list in Settings. */
    public function prune(): int
    {
        return OutboxMessage::query()->whereIn('status', [OutboxMessage::SENT, OutboxMessage::EXPIRED])
            ->where('updated_at', '<', CarbonImmutable::now()->subDays(30))
            ->delete();
    }

    private function deliver(OutboxMessage $row): bool
    {
        try {
            $user = $row->user ?? throw new \RuntimeException('The person no longer exists.');
            $message = self::open($row->payload, $user);
            if ($message === null) {
                $row->update(['status' => OutboxMessage::EXPIRED, 'payload' => '']);

                return false;
            }
            $locale = SchoolMail::localeOf($user);
            if ($message instanceof Notification) {
                $user->notifyNow($message->locale($locale));
            } elseif ($message instanceof Mailable) {
                Mail::to($user)->locale($locale)->send($message);
            } else {
                throw new \RuntimeException('Unreadable email.');
            }
        } catch (Throwable $e) {
            $pausedBefore = $this->limits->pausedUntil() !== null;
            $until = $this->limits->pauseFor($row, $e->getMessage());
            if (! $until || ! $pausedBefore) {
                report($e);
            }
            // Nothing is wrong with this email: it waits with all its tries. An urgent one keeps trying in the pause.
            if ($until && ! in_array($row->kind, self::URGENT, true)) {
                // A minute later than the others, so another email tries first after the pause.
                $row->update(['last_error' => Str::limit($e->getMessage(), 500), 'available_at' => $until->addMinute()]);

                return false;
            }
            $attempts = $row->attempts + 1;
            $row->update([
                'attempts' => $attempts,
                'last_error' => Str::limit($e->getMessage(), 500),
                'status' => $attempts >= OutboxMessage::MAX_ATTEMPTS || ! isset($user) ? OutboxMessage::FAILED : OutboxMessage::WAITING,
                'available_at' => CarbonImmutable::now()->addMinutes(self::RETRY_MINUTES[min($attempts, count(self::RETRY_MINUTES)) - 1]),
            ]);

            return false;
        }

        // A sent email's content (links with tokens in it) is not kept: the list only needs the subject.
        $row->update(['status' => OutboxMessage::SENT, 'sent_at' => CarbonImmutable::now(), 'attempts' => $row->attempts + 1, 'last_error' => null, 'payload' => '']);
        // The provider takes emails again: an urgent one got through in a pause.
        $this->limits->resume();

        return true;
    }

    /**
     * An email as it waits in the table: encrypted with the app's key, because
     * a reset or invitation email carries its link, which lets in whoever reads it.
     */
    public static function seal(Mailable|Notification $message): string
    {
        return Crypt::encryptString(serialize($message));
    }

    /**
     * What a sealed email says now; null when there is nothing left to say, as when
     * the class it is about was deleted, or when it was not written by
     * this app with this key (nothing else is ever read back as an email).
     */
    public static function open(string $payload, User $user): mixed
    {
        try {
            $message = unserialize(Crypt::decryptString($payload));
        } catch (Throwable $e) {
            return $e instanceof ModelNotFoundException || $e instanceof DecryptException ? null : throw $e;
        }

        return $message instanceof LooksAgain ? $message->asItStands($user) : $message;
    }

    /** The subject as the person will read it, for the list in Settings. */
    private function subject(User $user, Mailable|Notification $message): string
    {
        return $this->withLocale(SchoolMail::localeOf($user), function () use ($user, $message) {
            try {
                if (method_exists($message, 'envelope')) {
                    return (string) $message->envelope()->subject;
                }

                return method_exists($message, 'toMail') ? (string) $message->toMail($user)->subject : '';
            } catch (Throwable) {
                return '';
            }
        });
    }

    private function safely(callable $work): void
    {
        try {
            $work();
        } catch (Throwable $e) {
            report($e);
        }
    }
}
