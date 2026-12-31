<?php

namespace App\Support\Progress;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\RecoveryUse;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Pauses;
use App\Support\Schedule\SchoolClock;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Everything a student has done at the school so far, read once: the classes
 * of theirs already held (danced, or missed and how), the open spots they
 * covered and the recoveries they used. The manager's statistics of a
 * student, the student's own progress page and the achievements all count
 * from this, so they always agree.
 *
 * Attendance comes from absences: a class counts as danced unless a notice
 * or a no-show was recorded. Cancelled classes, classes outside the dates
 * of an enrolment and classes on dates the student was on a pause (an
 * injury, a long trip) are not in it.
 */
final readonly class StudentHistory
{
    /**
     * @param  Collection<int, Enrolment>  $enrolments
     * @param  Collection<int, HistoryEntry>  $entries  Oldest first.
     */
    public function __construct(
        public User $student,
        public Collection $enrolments,
        public Collection $entries,
    ) {}

    /** The whole history, or only one term's. */
    public static function of(User $student, ?Term $term = null): self
    {
        $now = CarbonImmutable::now();
        $with = ['danceClass.discipline', 'danceClass.level', 'danceClass.room'];
        $enrolments = Enrolment::query()->with([...$with, 'danceClass.scheduleChange.room', 'term'])
            ->where('user_id', $student->id)
            ->when($term, fn ($q) => $q->where('term_id', $term->id))
            ->get();
        $held = fn ($q) => $q->where('status', SessionStatus::Scheduled->value)->where('starts_at', '<=', $now);

        $sessions = ClassSession::query()->with($with)->where($held)->ofEnrolments($enrolments)->get();
        $absences = Absence::query()->where('user_id', $student->id)
            ->whereIn('class_session_id', $sessions->pluck('id'))->get()->keyBy('class_session_id');

        $pauses = app(Pauses::class)->of([$student->id]);
        $entries = collect();
        foreach ($sessions as $s) {
            if (! Pauses::covers($pauses, $student->id, $s->date->toDateString())) {
                $entries->push(HistoryEntry::ofClass($s, $enrolments->firstOrFail(fn (Enrolment $e) => $e->includes($s)), $absences->get($s->id)));
            }
        }

        $claims = SpotClaim::query()->active()
            ->with(collect($with)->map(fn (string $r) => 'session.'.$r)->all())
            ->where('user_id', $student->id)
            ->whereHas('session', fn ($q) => $held($q)->when($term, fn ($w) => $w->where('term_id', $term->id)))
            ->get()
            // In the class themselves by now, since they joined it later: counted as theirs.
            ->reject(fn (SpotClaim $c) => $enrolments->contains(fn (Enrolment $e) => $e->includes($c->session)))->values();
        foreach ($claims as $c) {
            $entries->push(HistoryEntry::ofSpot($c));
        }

        // A recovery used on a day they also covered a spot is that spot: counted once.
        $spotDays = $claims->map(fn (SpotClaim $c) => $c->session->date->toDateString())->flip();
        $clock = app(SchoolClock::class);
        $timezone = $clock->timezone();
        RecoveryUse::query()->where('user_id', $student->id)
            ->where('used_on', '<=', $clock->today()->toDateString())
            ->when($term, fn ($q) => $q->whereBetween('used_on', [$term->starts_on->toDateString(), $term->ends_on->toDateString()]))
            ->get()
            ->reject(fn (RecoveryUse $u) => $spotDays->has($u->used_on->toDateString()))
            ->each(fn (RecoveryUse $u) => $entries->push(HistoryEntry::ofRecovery($u->used_on, $timezone)));

        return new self($student, $enrolments, $entries->sortBy(fn (HistoryEntry $e) => [$e->at->getTimestamp(), $e->session ? $e->session->id : 0])->values());
    }

    /**
     * Their own classes that were held.
     *
     * @return Collection<int, HistoryEntry>
     */
    public function classes(): Collection
    {
        return $this->entries->filter(fn (HistoryEntry $e) => $e->isClass())->values();
    }

    /**
     * The open spots they covered.
     *
     * @return Collection<int, HistoryEntry>
     */
    public function spots(): Collection
    {
        return $this->entries->filter(fn (HistoryEntry $e) => $e->isSpot())->values();
    }

    /**
     * Every time they danced: their classes, covered spots and recoveries.
     *
     * @return Collection<int, HistoryEntry>
     */
    public function danced(): Collection
    {
        return $this->entries->filter(fn (HistoryEntry $e) => $e->danced())->values();
    }
}
