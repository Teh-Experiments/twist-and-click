<?php

namespace App\Support\Push;

use App\Models\Notice;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * News that can be taken back ("Ana can't come", "Ana can come after all").
 * The first goes out at once. A change of mind waits a few minutes, and is
 * never sent if it changes again before that, so someone tapping back and
 * forth cannot fill an inbox or use up the school's emails per hour.
 *
 * One thing about one person ($about) is in one state at a time. Classes off
 * and on again go through OffAndOn instead: one email there names several
 * dates, and nobody waits to hear of one.
 */
class RepeatedNews
{
    /** How long a change of mind waits. */
    public const CALM_MINUTES = 10;

    private const REMEMBER_SECONDS = 7 * 86400;

    public function __construct(private readonly Notices $notices) {}

    /**
     * $about is now $state: takes back news saying otherwise that has not left
     * yet. Returns the minutes to wait before telling this person, or null when
     * there is nothing to say, since it is what they last heard.
     *
     * @param  string  $usual  what they believe when nobody has told them anything
     */
    public function settle(User $to, string $about, string $state, string $usual): ?int
    {
        $last = $this->last($to, $about);
        $heard = $last['state'] ?? $usual;
        if ($last !== null && ($last['notice'] ?? null) !== null && $this->notices->takeBack($last['notice'])) {
            $heard = $last['before'];
        }
        $this->remember($to, $about, $heard, $heard);

        return match (true) {
            $heard === $state => null,
            $last === null => 0,
            default => self::CALM_MINUTES,
        };
    }

    /** They are being told, with this if it can still be taken back (it says nothing else). */
    public function told(User $to, string $about, string $state, ?Notice $notice = null): void
    {
        $this->remember($to, $about, $this->last($to, $about)['state'] ?? $state, $state, $notice?->id);
    }

    /** What they last heard counts no more, as when it was settled some other way. */
    public function forget(User $to, string $about): void
    {
        Cache::forget($this->key($to, $about));
    }

    /** @return array{before: string, state: string, notice?: ?int}|null */
    private function last(User $to, string $about): ?array
    {
        return Cache::get($this->key($to, $about));
    }

    private function remember(User $to, string $about, string $before, string $state, ?int $notice = null): void
    {
        Cache::put($this->key($to, $about), ['before' => $before, 'state' => $state, 'notice' => $notice], self::REMEMBER_SECONDS);
    }

    private function key(User $to, string $about): string
    {
        return "repeated-news|{$about}|{$to->id}";
    }
}
