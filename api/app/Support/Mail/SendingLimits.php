<?php

namespace App\Support\Mail;

use App\Models\OutboxMessage;
use App\Models\Setting;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/**
 * How many emails may leave now: the school's own limits (an hour, and a day
 * if it set one), and the pause after the email provider says that its limit
 * is reached.
 */
class SendingLimits
{
    private const PAUSED = 'outbox:paused-until';

    /** Providers count by the hour or by the day: after an hour one email tries again, and if it is refused another hour starts. */
    private const PAUSE_MINUTES = 60;

    /** What providers say when their own limit is reached (Gmail, cPanel, OVH, IONOS, Hostinger, Microsoft, Amazon...). */
    private const REFUSED = '/\b5\.4\.5\b|rate.?limit|throttl|sending limit'
        .'|\b(limit|quota)\b.{0,60}\b(exceeded|reached)\b|\b(exceeded|reached)\b.{0,60}\b(limit|quota|max(imum)? (emails|messages|defers))\b'
        .'|too many (failed )?(log-?in|sign-?in|authentication|messages|e?mails)\b/i';

    /** Other limits, which say nothing about the next email: the person's full mailbox, an email too big, connections at once. */
    private const SOMETHING_ELSE = '/\b552\b|\b[45]\.2\.2\b|storage|mailbox (is )?(full|over|quota)|user you are trying to contact|\bsize\b|concurrent|connections/i';

    public function hourly(): int
    {
        return (int) (Setting::loaded()->mail_hourly_limit ?? 100);
    }

    /** Null when the school set none. */
    public function daily(): ?int
    {
        return Setting::loaded()?->mail_daily_limit;
    }

    /** How many more emails may go out now, keeping free a twentieth (ten at most) of each limit, less what $urgent takes of it. */
    public function room(bool $keepSome = false, int $urgent = 0): int
    {
        $rooms = [$this->left($this->hourly(), CarbonImmutable::now()->subHour(), $keepSome, $urgent)];
        if ($this->daily() !== null) {
            $rooms[] = $this->left($this->daily(), CarbonImmutable::now()->subDay(), $keepSome, $urgent);
        }

        return max(0, min($rooms));
    }

    private function left(int $limit, CarbonImmutable $since, bool $keepSome, int $urgent): int
    {
        $sent = OutboxMessage::query()->where('sent_at', '>', $since)->count();

        return $limit - $sent - max($urgent, $keepSome ? min(10, intdiv($limit, 20)) : 0);
    }

    /** Whether the email server refused because its limit is reached, by what it answered. */
    public static function refused(?string $answer): bool
    {
        return $answer !== null && preg_match(self::REFUSED, $answer) === 1 && preg_match(self::SOMETHING_ELSE, $answer) === 0;
    }

    /**
     * Pauses the outbox (unless it is paused already) when the email server
     * refused $row because its limit is reached, and says until when. Null for
     * any other failure, and when this email is refused again after others got
     * through: then the limit is not the reason, and it must not stop the rest.
     */
    public function pauseFor(OutboxMessage $row, string $answer): ?CarbonImmutable
    {
        if (! self::refused($answer)) {
            return null;
        }
        if (self::refused($row->last_error) && OutboxMessage::query()->where('sent_at', '>', $row->updated_at)->exists()) {
            return null;
        }
        $until = $this->pausedUntil();
        if ($until === null) {
            $until = CarbonImmutable::now()->addMinutes(self::PAUSE_MINUTES);
            Cache::put(self::PAUSED, $until->getTimestamp(), $until);
        }

        return $until;
    }

    /** Ends the pause, if there is one, also for the email that started it. */
    public function resume(): void
    {
        if ($this->pausedUntil() === null) {
            return;
        }
        Cache::forget(self::PAUSED);
        $now = CarbonImmutable::now();
        OutboxMessage::query()->waiting()->where('attempts', 0)->whereNotNull('last_error')->where('available_at', '>', $now)->update(['available_at' => $now]);
    }

    public function pausedUntil(): ?CarbonImmutable
    {
        $until = Cache::get(self::PAUSED);

        return $until && $until > CarbonImmutable::now()->getTimestamp() ? CarbonImmutable::createFromTimestamp($until) : null;
    }
}
