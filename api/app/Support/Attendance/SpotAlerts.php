<?php

namespace App\Support\Attendance;

use App\Enums\NoticeGroup;
use App\Enums\SessionStatus;
use App\Mail\SpotOpened;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PushDevice;
use App\Models\SpotAlert;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use App\Support\Push\PushDevices;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

use function Illuminate\Support\defer;

/**
 * News of open spots, to phones or by email. Each student chooses the classes they want to hear about
 * (none until they turn one on). When a spot they could take opens in one of
 * them, they are told once for that date, the way they chose (Notices).
 *
 * The check runs from the hosting's scheduled task (cron, every five
 * minutes), and also while people use the app when no scheduled task has run
 * lately, so it works on hosting without cron, only less punctually.
 */
class SpotAlerts
{
    /** Cache key holding when the scheduled task last ran. */
    public const CRON_SEEN = 'spot-alerts:cron-seen';

    public function __construct(
        private readonly OpenSpots $spots,
        private readonly SessionRoster $roster,
        private readonly Absences $absences,
        private readonly SessionScheduler $scheduler,
        private readonly Notices $notices,
    ) {}

    /**
     * The classes where this student could cover a spot this term (same
     * discipline, same level or lower, not their own), with whether they
     * are told about each.
     *
     * @return Collection<int, array{class: DanceClass, enabled: bool}>
     */
    public function choicesFor(User $student): Collection
    {
        $term = $this->scheduler->currentTerm();
        if ($term === null) {
            return collect();
        }

        $mine = Enrolment::query()
            ->with('danceClass.level')
            ->where('user_id', $student->id)
            ->where('term_id', $term->id)
            ->notEndedBy($this->scheduler->today())
            ->get();
        $ownClasses = $mine->pluck('dance_class_id');
        // Highest level per discipline the student dances at this term.
        $top = $mine->groupBy(fn (Enrolment $e) => $e->danceClass->discipline_id)
            ->map(fn (Collection $es) => $es->max(fn (Enrolment $e) => $e->danceClass->level->position));

        $enabled = SpotAlert::query()->where('user_id', $student->id)->pluck('dance_class_id')->flip();

        return DanceClass::query()
            ->with(['discipline', 'level', 'room'])
            ->where('active', true)
            ->where('open_spots_blocked', false)
            ->whereIn('discipline_id', $top->keys())
            ->whereNotIn('id', $ownClasses)
            ->whereHas('discipline', fn ($q) => $q->where('partnered', true))
            ->orderBy('weekday')
            ->orderBy('starts_at')
            ->get()
            ->filter(fn (DanceClass $c) => $c->level->position <= $top[$c->discipline_id])
            ->map(fn (DanceClass $c) => ['class' => $c, 'enabled' => $enabled->has($c->id)])
            ->values();
    }

    /** Turn the news of one class on or off. Only classes the student could cover can be turned on. */
    public function set(User $student, DanceClass $class, bool $on): void
    {
        if (! $on) {
            DB::transaction(fn () => SpotAlert::query()->where('user_id', $student->id)->where('dance_class_id', $class->id)->delete(), attempts: 3);

            return;
        }
        abort_unless($this->choicesFor($student)->contains(fn ($c) => $c['class']->id === $class->id), 422, __('spots.alert_not_eligible'));
        DB::transaction(fn () => SpotAlert::query()->firstOrCreate(['user_id' => $student->id, 'dance_class_id' => $class->id]), attempts: 3);
    }

    /** The news of every class they could cover, in one go. */
    public function setAll(User $student, bool $on): void
    {
        $classes = $this->choicesFor($student)->pluck('class.id');
        DB::transaction(function () use ($student, $on, $classes) {
            if (! $on) {
                SpotAlert::query()->where('user_id', $student->id)->delete();

                return;
            }
            SpotAlert::query()->insertOrIgnore($classes->map(fn (int $id) => [
                'user_id' => $student->id, 'dance_class_id' => $id, 'created_at' => now(), 'updated_at' => now(),
            ])->all());
        }, attempts: 3);
    }

    /**
     * Tell everyone waiting for a spot that is open now, in every session
     * in the window (or only the given ones). Returns how many were told.
     *
     * @param  Collection<int, ClassSession>|null  $only
     */
    public function run(?Collection $only = null): int
    {
        if (! $this->spots->enabled() || ! SpotAlert::query()->exists()) {
            return 0;
        }
        // Without an email account, only those with a phone to tell.
        $byEmail = SchoolMail::configured();
        if (! $byEmail && ! (PushDevices::enabled() && PushDevice::query()->exists())) {
            return 0;
        }

        $now = CarbonImmutable::now();
        $sessions = ($only ?? ClassSession::query()
            ->where('status', SessionStatus::Scheduled->value)
            ->where('starts_at', '>', $now)
            ->where('starts_at', '<=', $now->addHours($this->absences->noticeHours()))
            ->whereIn('dance_class_id', SpotAlert::query()->select('dance_class_id'))
            ->get())
            ->each->loadMissing(['danceClass.discipline', 'danceClass.level', 'danceClass.room'])
            ->filter(fn (ClassSession $s) => $this->spots->canOpen($s));
        if ($sessions->isEmpty()) {
            return 0;
        }

        $rosters = $this->roster->load($sessions);
        $sent = 0;
        foreach ($sessions as $session) {
            $r = $rosters[$session->id];
            $open = $this->spots->open($session, $r->counts());
            if ($open === null) {
                continue;
            }

            $waiting = User::query()->with('pushDevices')
                ->where('active', true)
                ->whereIn('id', SpotAlert::query()->where('dance_class_id', $session->dance_class_id)->select('user_id'))
                ->whereNotIn('id', DB::table('spot_alert_sends')->where('class_session_id', $session->id)->select('user_id'))
                // Nor to whoever has it, or gave it back.
                ->whereNotIn('id', SpotClaim::query()->where('class_session_id', $session->id)->select('user_id'))
                ->get();
            $refusals = $this->spots->refusals($waiting->modelKeys(), $session, $open['role']);

            foreach ($waiting as $student) {
                if ($refusals[$student->id] !== null || (! $byEmail && ! Notices::ways($student, NoticeGroup::Spots)['push'])) {
                    continue;
                }
                // Record first, so two runs at once cannot both send.
                try {
                    DB::table('spot_alert_sends')->insert([
                        'user_id' => $student->id, 'class_session_id' => $session->id, 'sent_at' => $now,
                    ]);
                } catch (UniqueConstraintViolationException) {
                    continue;
                }
                // Too late once the class has started.
                $this->notices->tell($student, new SpotOpened($session, $open['role']), NoticeGroup::Spots, 'open_spot', $session->starts_at);
                $sent++;
            }
        }

        return $sent;
    }

    /** Check one session after the response is sent, e.g. right after a late absence notice. */
    public function soon(ClassSession $session): void
    {
        defer(fn () => $this->safely(fn () => $this->run(collect([$session->fresh()])->filter())));
    }

    /**
     * Run while people use the app, at most every five minutes, when the
     * scheduled task has not run in the last quarter of an hour.
     */
    public function runIfDue(): void
    {
        if ($this->cronSeen()) {
            return;
        }
        if (Cache::add('spot-alerts:lottery', true, 300)) {
            defer(fn () => $this->safely(fn () => $this->run()));
        }
    }

    /** Whether the scheduled task ran in the last quarter of an hour. */
    public function cronSeen(): bool
    {
        return Cache::get(self::CRON_SEEN, 0) > CarbonImmutable::now()->subMinutes(15)->getTimestamp();
    }

    /** After the response nobody sees an error, so it is only logged. */
    private function safely(callable $check): void
    {
        try {
            $check();
        } catch (Throwable $e) {
            report($e);
        }
    }
}
