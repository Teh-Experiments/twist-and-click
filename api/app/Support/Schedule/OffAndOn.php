<?php

namespace App\Support\Schedule;

use App\Models\User;
use App\Support\Push\Notices;
use Illuminate\Support\Facades\Cache;

/**
 * News that a class is off, and that it is on after all. When a manager takes
 * a cancellation back at once, part of the school may not have been told of it
 * yet: that news is taken back too, and those people hear nothing, instead of
 * only that a class nobody told them about "takes place after all".
 *
 * One email here can name several dates (a week of holidays), of which only
 * some may be on again. News about one thing at a time goes through
 * RepeatedNews.
 */
class OffAndOn
{
    public const OFF = 'off';

    public const ON = 'on';

    private const REMEMBER_SECONDS = 7 * 86400;

    /** What is remembered of each person; only the last news can still be waiting. */
    private const MOST = 20;

    public function __construct(private readonly Notices $notices) {}

    /**
     * Which of these dates this person has to be told about, once the news
     * about them that has not left is taken back.
     *
     * @param  self::OFF|self::ON  $news
     * @param  non-empty-list<int>  $dates  session ids
     * @return array{tell: list<int>, after: ?int} "after": the notice that said the opposite of all of them, which may be leaving now
     */
    public function toTell(User $to, string $news, array $dates): array
    {
        [$kept, $tell, $after] = [[], $dates, null];
        foreach ($this->remembered($to) as $last) {
            if (array_intersect($last['dates'], $dates) === []) {
                $kept[] = $last;
            } elseif (array_diff($last['dates'], $dates) !== []) {
                // It names other dates too, which still have to be told: it leaves as it is, and there is no more to do with it.
                continue;
            } elseif (! $this->notices->takeBack($last['notice'])) {
                $after = $last['news'] !== $news && array_diff($dates, $last['dates']) === [] ? $last['notice'] : null;
            } elseif ($last['news'] !== $news) {
                $tell = array_diff($tell, $last['dates']);
            }
        }
        $this->remember($to, $kept);

        return ['tell' => array_values($tell), 'after' => $after];
    }

    /**
     * They are being told, with this notice.
     *
     * @param  self::OFF|self::ON  $news
     * @param  list<int>  $dates
     */
    public function told(User $to, string $news, array $dates, int $notice): void
    {
        $this->remember($to, [...$this->remembered($to), ['news' => $news, 'dates' => $dates, 'notice' => $notice]]);
    }

    /** @return list<array{news: string, dates: list<int>, notice: int}> */
    private function remembered(User $to): array
    {
        return Cache::get($this->key($to), []);
    }

    /** @param  list<array{news: string, dates: list<int>, notice: int}>  $news */
    private function remember(User $to, array $news): void
    {
        Cache::put($this->key($to), array_slice($news, -self::MOST), self::REMEMBER_SECONDS);
    }

    private function key(User $to): string
    {
        return "off-and-on|{$to->id}";
    }
}
