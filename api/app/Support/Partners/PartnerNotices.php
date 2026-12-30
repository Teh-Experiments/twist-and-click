<?php

namespace App\Support\Partners;

use App\Enums\NoticeGroup;
use App\Enums\PartnerRequestStatus;
use App\Enums\SessionStatus;
use App\Mail\PartnerNews;
use App\Models\Absence;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\Notice;
use App\Models\PartnerRequest;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Attendance\Pauses;
use App\Support\Push\Notices;
use App\Support\Push\RepeatedNews;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\RateLimiter;

/**
 * What a student is told about their partner in a class: that they cannot
 * come to one (or can after all), never why (pauses are in PauseNotices); that
 * someone asks to be linked with them, or answers no; that the school has
 * linked them; and that their partner has left the class.
 * By notification or email, unless they turned those off in their profile, and
 * on Home. A student can only cause so many a day; the screens always tell.
 */
class PartnerNotices
{
    /** News to partners one student can cause in a day. */
    private const DAILY = 20;

    public function __construct(
        private readonly Couples $couples,
        private readonly Pauses $pauses,
        private readonly Absences $absences,
        private readonly Notices $notices,
        private readonly RepeatedNews $repeated,
    ) {}

    /** This student cannot come to a class that has not started: tell their partner there. */
    public function absent(User $student, ClassSession $session): void
    {
        $this->aboutSession('absent', $student, $session);
    }

    /**
     * This student cannot come to several classes: one notice per class they
     * share with a partner, with all its dates.
     *
     * @param  Collection<int, ClassSession>  $sessions
     */
    public function absentOn(User $student, Collection $sessions): void
    {
        $sessions->groupBy('dance_class_id')->each(function (Collection $dates) use ($student) {
            if ($dates->count() === 1) {
                $this->absent($student, $dates->first());

                return;
            }
            $told = $dates->map(fn (ClassSession $s) => ['session' => $s, 'partner' => $this->expectedPartner($student, $s)])
                // Neither those who would not come anyway, nor the dates they already know about.
                ->filter(fn (array $d) => $d['partner'] !== null
                    && $this->repeated->settle($d['partner'], $this->about($student, $d['session']), 'absent', 'back') !== null);
            // By partner: a student may change partner between two terms.
            foreach ($told->groupBy(fn (array $d) => $d['partner']->id) as $theirs) {
                $days = $theirs->pluck('session');
                $partner = $theirs->first()['partner'];
                $sent = $this->sendFrom($student, $partner, $days->count() === 1
                    ? new PartnerNews('absent', $student->name, $days->first()->danceClass, $days->first())
                    : new PartnerNews('away', $student->name, $days->first()->danceClass, dates: $days->map(fn (ClassSession $s) => $s->date->toDateString())->values()->all()),
                    $days->last()->starts_at);
                if ($sent) {
                    $days->each(fn (ClassSession $s) => $this->repeated->told($partner, $this->about($student, $s), 'absent'));
                }
            }
        });
    }

    /** They can come after all. */
    public function back(User $student, ClassSession $session): void
    {
        $this->aboutSession('back', $student, $session);
    }

    /** Someone asks to be linked with this student. Taking it back and asking again waits a little, and leaves only if it is still so. */
    public function asked(PartnerRequest $request, User $partner): void
    {
        $this->aboutRequest('asked', 'withdrawn', $request, $partner);
    }

    /** They do not any more, whether this student had answered or not. */
    public function withdrawn(PartnerRequest $request, User $partner): void
    {
        $this->aboutRequest('withdrawn', 'asked', $request, $partner);
    }

    private function aboutRequest(string $news, string $usual, PartnerRequest $request, User $partner): void
    {
        $about = $this->request($request->user, $request->dance_class_id, $request->term_id);
        $wait = $this->repeated->settle($partner, $about, $news, $usual);
        // Whoever said yes knows of it, even if the news that they were asked never left.
        if ($wait === null && ! ($news === 'withdrawn' && $request->status === PartnerRequestStatus::Accepted)) {
            return;
        }
        $mail = (new PartnerNews($news, $request->user->name, $request->danceClass, term: $request->term->name))->about($news === 'asked' ? $request : null);
        if ($told = $this->sendFrom($request->user, $partner, $mail, null, $wait ?? 0)) {
            $this->repeated->told($partner, $about, $news, $told);
        }
    }

    /**
     * The school turned a request down. Whoever asked is told by the address
     * they typed, unless the partner had said yes: they never learn whether it
     * is a student's. The partner is told if they had heard of the request.
     *
     * @param  bool  $agreed  the partner had said yes
     */
    public function rejected(PartnerRequest $request, ?User $partner, bool $agreed): void
    {
        $news = fn (string $name) => new PartnerNews('rejected', $name, $request->danceClass, term: $request->term->name);
        $this->send($request->user, $news($agreed && $partner ? $partner->name : $request->partner_email));
        if ($partner === null) {
            return;
        }
        $about = $this->request($request->user, $request->dance_class_id, $request->term_id);
        if ($this->repeated->settle($partner, $about, 'withdrawn', 'asked') !== null || $agreed) {
            $this->send($partner, $news($request->user->name));
        }
        $this->repeated->forget($partner, $about);
    }

    /**
     * The partner said no, or no longer yes. Whoever asked reads the address
     * they typed, unless the partner had said yes and they know who it is.
     */
    public function declined(PartnerRequest $request, User $partner, bool $agreed): void
    {
        $this->sendFrom($partner, $request->user, new PartnerNews('declined', $agreed ? $partner->name : $request->partner_email, $request->danceClass, term: $request->term->name));
    }

    /**
     * This student is no longer in a class where they had a partner.
     *
     * @param  Collection<int, ClassCouple>  $couples  theirs with one partner in one class, one per term
     */
    public function left(User $student, Collection $couples): void
    {
        $couple = $couples->first();
        $this->send($couple->partnerOf($student->id), new PartnerNews('left', $student->name, $couple->danceClass, term: $this->terms($couples)));
    }

    /** @param  Collection<int, ClassCouple>  $couples */
    private function terms(Collection $couples): string
    {
        return $couples->map(fn (ClassCouple $c) => $c->term->name)->unique()->implode(', ');
    }

    private function request(User $asker, int $classId, int $termId): string
    {
        return "partner-request|{$asker->id}|{$classId}|{$termId}";
    }

    /**
     * The school linked them, after they both agreed.
     *
     * @param  Collection<int, ClassCouple>  $later  the same two, in the terms they had signed up for after that one
     */
    public function linked(ClassCouple $couple, Collection $later): void
    {
        $terms = $this->terms(collect([$couple])->concat($later));
        foreach ([$couple->first, $couple->second] as $student) {
            // Settled: if they ask again one day, it is news.
            $this->repeated->forget($student, $this->request($couple->partnerOf($student->id), $couple->dance_class_id, $couple->term_id));
            $news = new PartnerNews('linked', $couple->partnerOf($student->id)->name, $couple->danceClass, term: $terms);
            $this->send($student, $news->starting($this->couples->enrolmentOf($student->id, $couple->danceClass, $couple->term), $couple->firstDay()));
        }
    }

    /**
     * The student's partner in each of these sessions, and whether they are
     * coming: null once the class has started, which is not theirs to know.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return array<int, array{name: string, coming: ?bool}> by session id
     */
    public function forStudent(User $student, Collection $sessions): array
    {
        $couples = collect($this->couples->on($sessions, $student->id))->map->first()->filter();
        $ids = $couples->map(fn (ClassCouple $c) => $c->partnerIdOf($student->id))->unique()->values();
        if ($ids->isEmpty()) {
            return [];
        }
        $away = Absence::query()->whereIn('user_id', $ids)->whereIn('class_session_id', $couples->keys())
            ->get()->keyBy(fn (Absence $a) => $a->class_session_id.'-'.$a->user_id);
        $pauses = $this->pauses->of($ids);

        return $sessions->filter(fn (ClassSession $s) => $couples->has($s->id))->mapWithKeys(function (ClassSession $s) use ($couples, $student, $away, $pauses) {
            $partner = $couples[$s->id]->partnerOf($student->id);

            return [$s->id => ['name' => $partner->name, 'coming' => $this->absences->hasStarted($s) ? null
                : ! $away->has($s->id.'-'.$partner->id) && ! Pauses::covers($pauses, $partner->id, $s->date->toDateString())]];
        })->all();
    }

    /** Only a partner who would come themselves is told. */
    private function aboutSession(string $news, User $student, ClassSession $session): void
    {
        // Nothing to come back to: the class is off, or they are away on a pause that day.
        if ($news === 'back' && ($session->status !== SessionStatus::Scheduled || $this->pauses->on($student->id, $session->date->toDateString()) !== null)) {
            return;
        }
        $partner = $this->expectedPartner($student, $session);
        if ($partner === null) {
            return;
        }
        $about = $this->about($student, $session);
        $wait = $this->repeated->settle($partner, $about, $news, $news === 'absent' ? 'back' : 'absent');
        if ($wait === null) {
            return;
        }
        $mail = new PartnerNews($news, $student->name, $session->danceClass, $session);
        if ($news === 'back') {
            $mail->coming($student, $session->date->toDateString());
        }
        $told = $this->sendFrom($student, $partner, $mail, $session->starts_at, $wait);
        if ($told) {
            $this->repeated->told($partner, $about, $news, $told);
        }
    }

    private function about(User $student, ClassSession $session): string
    {
        return "partner|{$student->id}|{$session->id}";
    }

    /** Their partner that day, if the class has not started and the partner would come. */
    private function expectedPartner(User $student, ClassSession $session): ?User
    {
        if ($this->absences->hasStarted($session)) {
            return null;
        }
        $partner = $this->couples->on(collect([$session]), $student->id)[$session->id]->first()?->partnerOf($student->id);
        $expected = $partner !== null
            && ! Absence::query()->where('user_id', $partner->id)->where('class_session_id', $session->id)->exists()
            && $this->pauses->on($partner->id, $session->date->toDateString()) === null;

        return $expected ? $partner : null;
    }

    /** News caused by a student, which counts for the most they can cause in a day. */
    private function sendFrom(User $student, User $to, PartnerNews $news, ?CarbonImmutable $expiresAt = null, int $wait = 0): ?Notice
    {
        if (! $this->wants($to) || ! RateLimiter::attempt('partner-emails|'.$student->id, self::DAILY, fn () => true, 86400)) {
            return null;
        }

        return $this->send($to, $news, $expiresAt, $wait);
    }

    public function send(User $to, PartnerNews $news, ?CarbonImmutable $expiresAt = null, int $wait = 0): ?Notice
    {
        return $this->wants($to)
            ? $this->notices->tell($to, $news, $expiresAt, CarbonImmutable::now()->addMinutes($wait))
            : null;
    }

    private function wants(User $to): bool
    {
        return $to->active && Notices::wants($to, NoticeGroup::Partner);
    }
}
