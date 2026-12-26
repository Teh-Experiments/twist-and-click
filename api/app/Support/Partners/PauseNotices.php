<?php

namespace App\Support\Partners;

use App\Enums\SessionStatus;
use App\Mail\PartnerNews;
use App\Models\Absence;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\StudentPause;
use App\Models\User;
use App\Support\Attendance\Pauses;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/**
 * Tells a student's partners about their pauses, never why: when one starts,
 * when its dates change and when they will be in class after all. One notice
 * per class they share, and none when nothing changes for the partner.
 */
class PauseNotices
{
    /** What a partner has heard when there is no pause on their classes. */
    private const HERE = 'here';

    public function __construct(
        private readonly PartnerNotices $partners,
        private readonly RepeatedNews $repeated,
        private readonly Pauses $pauses,
    ) {}

    /**
     * A pause was added (no $before), changed, or deleted (no $after). Call
     * it once it is saved.
     */
    public function changed(User $student, ?StudentPause $before, ?StudentPause $after): void
    {
        ClassCouple::query()->with(['term', 'danceClass.discipline', 'danceClass.level', 'first', 'second'])
            ->withStudent($student->id)->get()
            // One notice when a couple goes on into the next term.
            ->groupBy(fn (ClassCouple $couple) => $couple->dance_class_id.'-'.$couple->partnerIdOf($student->id))
            ->each(function (Collection $couples) use ($student, $before, $after) {
                $days = $couples->flatMap($this->daysToCome(...))->sortBy('starts_at')->values();
                [$old, $new] = [$this->state($before, $days), $this->state($after, $days)];
                if ($old === $new) {
                    return;
                }
                $couple = $couples->first();
                $pauseId = $this->idToTell($student, $couple, $before, $after);
                $news = $new === self::HERE
                    ? $this->backFrom($student, $before, $couple, $days)
                    : new PartnerNews('paused', $student->name, $couple->danceClass, awayFrom: $after->starts_on->toDateString(), awayUntil: $after->ends_on?->toDateString());
                if ($news !== null) {
                    $this->tell($student, $couple, $news, $new, $old, $pauseId);
                }
                if ($after === null) {
                    // Dates as text: the cache gives no objects back (config cache.serializable_classes).
                    Cache::put($this->deletedKey($student, $couple), [
                        'id' => $pauseId, 'from' => $before->starts_on->toDateString(), 'until' => $before->ends_on?->toDateString(),
                    ], RepeatedNews::CALM_MINUTES * 60);
                }
            });
    }

    /** At once the first time; a change of mind waits a little, and is not sent if it changes back. */
    private function tell(User $student, ClassCouple $couple, PartnerNews $news, string $state, string $before, int $pauseId): void
    {
        $partner = $couple->partnerOf($student->id);
        // Each pause on its own: news about one says nothing of the others.
        $about = "pause|{$pauseId}|{$couple->dance_class_id}";
        $wait = $this->repeated->wait($partner, $about, $state, $before);
        if ($wait === null) {
            return;
        }
        if ($told = $this->partners->send($partner, $news, null, $wait)) {
            $this->repeated->told($partner, $about, $state, $told);
        }
    }

    /**
     * A pause deleted and typed again a moment later is the same one for the
     * partner, who has not heard yet that it went: they only hear new dates.
     */
    private function idToTell(User $student, ClassCouple $couple, ?StudentPause $before, ?StudentPause $after): int
    {
        $id = ($after ?? $before)?->id;
        $same = "pause-same|{$id}|{$couple->dance_class_id}";
        if ($before === null && $after !== null && $gone = Cache::pull($this->deletedKey($student, $couple))) {
            $apart = ($gone['until'] !== null && $gone['until'] < $after->starts_on->toDateString())
                || ($after->ends_on !== null && $after->ends_on->toDateString() < $gone['from']);
            if (! $apart) {
                Cache::put($same, $gone['id'], 7 * 86400);
            }
        }

        return (int) Cache::get($same, $id);
    }

    private function deletedKey(User $student, ClassCouple $couple): string
    {
        return "pause-deleted|{$student->id}|{$couple->dance_class_id}|{$couple->partnerIdOf($student->id)}";
    }

    /**
     * The first day of the old pause they will dance together now, and the
     * next time away that still stands. Null when none of its days is left:
     * they are over, on another pause or the student has said they can't come.
     *
     * @param  Collection<int, ClassSession>  $days
     */
    private function backFrom(User $student, StudentPause $old, ClassCouple $couple, Collection $days): ?PartnerNews
    {
        $pauses = $this->pauses->of([$student->id]);
        $notices = Absence::query()->where('user_id', $student->id)->whereIn('class_session_id', $days->pluck('id'))->pluck('class_session_id');
        $first = $days->first(fn (ClassSession $s) => $old->covers($s->date)
            && ! $notices->contains($s->id)
            && ! Pauses::covers($pauses, $student->id, $s->date->toDateString()));
        if ($first === null) {
            return null;
        }
        $still = $pauses->get($student->id, collect())->sortBy('starts_on')
            ->first(fn (StudentPause $p) => $days->contains(fn (ClassSession $s) => $p->covers($s->date)));

        $news = new PartnerNews('unpaused', $student->name, $couple->danceClass, $first,
            awayFrom: $still?->starts_on->toDateString(), awayUntil: $still?->ends_on?->toDateString());

        return $news->coming($student, $days->last(fn (ClassSession $s) => $old->covers($s->date))->date->toDateString());
    }

    /**
     * What a pause means for these days: its dates, or nothing when it touches none.
     *
     * @param  Collection<int, ClassSession>  $days
     */
    private function state(?StudentPause $pause, Collection $days): string
    {
        return $pause !== null && $days->contains(fn (ClassSession $s) => $pause->covers($s->date))
            ? $pause->starts_on->toDateString().' '.$pause->ends_on?->toDateString()
            : self::HERE;
    }

    /** @return Collection<int, ClassSession> the class's dates still to come, not cancelled, while they are a couple */
    private function daysToCome(ClassCouple $couple): Collection
    {
        return ClassSession::query()
            ->where('dance_class_id', $couple->dance_class_id)->where('term_id', $couple->term_id)
            ->where('status', SessionStatus::Scheduled->value)
            ->where('starts_at', '>', CarbonImmutable::now())
            ->where('date', '>=', $couple->firstDay()->toDateString())
            ->where('date', '<=', $couple->lastDay()->toDateString())
            ->get()->toBase();
    }
}
