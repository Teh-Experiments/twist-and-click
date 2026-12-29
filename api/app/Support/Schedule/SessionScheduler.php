<?php

namespace App\Support\Schedule;

use App\Enums\CancelReason;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\Setting;
use App\Models\Term;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Keeps the dated sessions in line with the weekly classes, terms and holidays.
 *
 * Only sessions that have not started yet are touched, so the ones already
 * held, earlier today too, keep their history when a class, term or holiday
 * changes. A date that goes and is there again later comes back cancelled if
 * it was (RemovedDates).
 */
class SessionScheduler
{
    /** @var Collection<int, Holiday>|null */
    private ?Collection $holidays = null;

    public function __construct(private readonly RemovedDates $removed) {}

    public function timezone(): string
    {
        return Setting::loaded()->timezone ?? config('app.timezone');
    }

    /** Today's local date at the school, as a plain date (midnight UTC). */
    public function today(): CarbonImmutable
    {
        return CarbonImmutable::parse(CarbonImmutable::now($this->timezone())->toDateString());
    }

    /**
     * The term running today, or else the next one to start, or else the last one.
     */
    public function currentTerm(): ?Term
    {
        $today = $this->today()->toDateString();

        return Term::query()->where('starts_on', '<=', $today)->where('ends_on', '>=', $today)->first()
            ?? Term::query()->where('starts_on', '>', $today)->orderBy('starts_on')->first()
            ?? Term::query()->orderByDesc('ends_on')->first();
    }

    /**
     * Enrolments in the current term that cover today (or the term's first or
     * last day, when today falls outside it): who is in each class right now.
     * Null when there are no terms.
     *
     * @return Builder<Enrolment>|null
     */
    public function currentEnrolments(): ?Builder
    {
        $term = $this->currentTerm();
        if (! $term) {
            return null;
        }

        return Enrolment::query()->where('enrolments.term_id', $term->id)->covering($this->referenceDay($term));
    }

    /** The day a term's numbers are taken on: today, kept inside the term. */
    public function referenceDay(Term $term): CarbonImmutable
    {
        return $this->today()->max($term->starts_on)->min($term->ends_on);
    }

    /** Rebuilds future sessions of one class in every current or future term. */
    public function syncClass(DanceClass $class): void
    {
        $this->holidays = null;
        DB::transaction(function () use ($class) {
            foreach ($this->openTerms() as $term) {
                $this->sync($class, $term);
            }
        });
    }

    /** Rebuilds future sessions of every class in one term. */
    public function syncTerm(Term $term): void
    {
        $this->holidays = null;
        DB::transaction(function () use ($term) {
            DanceClass::query()->each(fn (DanceClass $class) => $this->sync($class, $term, studentsToo: true));
        });
    }

    /** Rebuilds every future session, e.g. after the school's time zone changes. */
    public function syncAll(): void
    {
        $this->holidays = null;
        DB::transaction(function () {
            foreach ($this->openTerms() as $term) {
                DanceClass::query()->each(fn (DanceClass $class) => $this->sync($class, $term));
            }
        });
    }

    /**
     * Re-checks future sessions between two dates against the holidays:
     * cancels the ones a holiday covers and restores the ones no holiday covers any more.
     * Sessions a manager cancelled by hand are left alone.
     */
    public function applyHolidays(CarbonImmutable $from, CarbonImmutable $to): void
    {
        $this->holidays = null;

        ClassSession::query()
            ->where('starts_at', '>', CarbonImmutable::now())
            ->whereBetween('date', [$from->toDateString(), $to->toDateString()])
            ->where(fn ($q) => $q->whereNull('cancel_reason')->orWhere('cancel_reason', CancelReason::Holiday))
            ->each(function (ClassSession $session) {
                $session->fill($this->holidayState($session->date))->save();
            });
    }

    /** The holiday covering a local date, if any. */
    public function holidayOn(CarbonImmutable $date): ?Holiday
    {
        $this->holidays ??= Holiday::query()->get();
        $day = $date->toDateString();

        return $this->holidays->first(
            fn (Holiday $h) => $h->starts_on->toDateString() <= $day && $h->ends_on->toDateString() >= $day,
        );
    }

    /**
     * The future sessions that saving this class as it is now (with unsaved
     * changes) would delete, such as the dates of its old weekday.
     *
     * @return Collection<int, ClassSession>
     */
    public function removedBy(DanceClass $class): Collection
    {
        if (! $class->exists) {
            return collect();
        }

        return $this->openTerms()->flatMap(fn (Term $term) => $this->unwanted($class, $term))->values();
    }

    /**
     * The future sessions that saving this term with its unsaved dates would
     * delete, of every class.
     *
     * @return Collection<int, ClassSession>
     */
    public function removedByTerm(Term $term): Collection
    {
        return DanceClass::query()->get()->toBase()->flatMap(fn (DanceClass $class) => $this->unwanted($class, $term))->values();
    }

    /** @return Collection<int, ClassSession> */
    private function unwanted(DanceClass $class, Term $term): Collection
    {
        [$existing, $wanted] = $this->plan($class, $term);

        return $existing->except(array_map(fn (CarbonImmutable $d) => $d->toDateString(), $wanted))->values();
    }

    /** @param  bool  $studentsToo  their notices for a date that goes come back with it */
    private function sync(DanceClass $class, Term $term, bool $studentsToo = false): void
    {
        [$existing, $wanted] = $this->plan($class, $term);
        $before = $wanted === [] ? collect() : $this->removed->of($class);

        $keep = [];
        foreach ($wanted as $date) {
            $key = $date->toDateString();
            $keep[$key] = true;
            $session = $existing->get($key) ?? new ClassSession([
                'dance_class_id' => $class->id,
                'term_id' => $term->id,
                'date' => $key,
            ]);
            $session->fill($this->placement($class, $session, $date));
            if ($session->cancel_reason !== CancelReason::Manual) {
                $session->fill($this->holidayState($date));
            }
            $was = $session->exists ? null : $before->get($key);
            $was === null ? $session->save() : $this->removed->restore($session, $was);
        }

        $gone = $existing->except(array_keys($keep));
        $this->removed->keep($class, $gone->values(), $studentsToo, $this->today());
        $gone->each->delete();
    }

    /**
     * The class's sessions in a term that have not started, by date, and the
     * dates it should have. Today is none of them once today's class has begun.
     *
     * @return array{0: Collection<string, ClassSession>, 1: list<CarbonImmutable>}
     */
    private function plan(DanceClass $class, Term $term): array
    {
        $now = CarbonImmutable::now();
        [$held, $existing] = ClassSession::query()
            ->where('dance_class_id', $class->id)
            ->where('term_id', $term->id)
            ->where('date', '>=', $this->today()->toDateString())
            ->get()
            ->toBase() // a plain collection: Eloquent's except() works on primary keys
            ->keyBy(fn (ClassSession $s) => $s->date->toDateString())
            ->partition(fn (ClassSession $s) => $s->starts_at->lessThanOrEqualTo($now));
        $first = $held->isEmpty() ? $this->today() : $this->today()->addDay();
        $from = $term->starts_on->max($first)->max($class->starts_on ?? $term->starts_on);

        $wanted = [];
        if ($class->active && $from <= $term->ends_on) {
            foreach (CarbonPeriod::create($from, $term->ends_on) as $day) {
                $date = CarbonImmutable::parse($day->toDateString());
                if ($day->isoWeekday() === $class->timesOn($day)->weekday && ($existing->has($day->toDateString()) || $this->stillToCome($class, $date, $now))) {
                    $wanted[] = $date;
                }
            }
        }

        return [$existing, $wanted];
    }

    /** A class saved this evening was not held this morning: only a date that has not started is added. */
    private function stillToCome(DanceClass $class, CarbonImmutable $date, CarbonImmutable $now): bool
    {
        return CarbonImmutable::parse($date->toDateString().' '.$class->timesOn($date)->starts_at, $this->timezone())->greaterThan($now);
    }

    /**
     * When and where a date is held: its own time, length and room, if a
     * manager changed only that date, and its class's for the rest.
     *
     * @return array{starts_at: CarbonImmutable, ends_at: CarbonImmutable, room_id: ?int} times in UTC; no room when it is the class's
     */
    public function placement(DanceClass $class, ClassSession $session, CarbonImmutable $date): array
    {
        $times = $class->timesOn($date);
        $start = CarbonImmutable::parse($date->toDateString().' '.($session->own_starts_at ?? $times->starts_at), $this->timezone());
        $roomId = $session->own_room_id ?? $times->room_id;

        return [
            'starts_at' => $start->utc(),
            'ends_at' => $start->addMinutes($session->own_duration_minutes ?? $times->duration_minutes)->utc(),
            'room_id' => $roomId === $class->room_id ? null : $roomId,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function holidayState(CarbonImmutable $date): array
    {
        $holiday = $this->holidayOn($date);

        return $holiday
            ? ['status' => SessionStatus::Cancelled, 'cancel_reason' => CancelReason::Holiday, 'holiday_id' => $holiday->id]
            : ['status' => SessionStatus::Scheduled, 'cancel_reason' => null, 'holiday_id' => null];
    }

    /** @return Collection<int, Term> */
    private function openTerms(): Collection
    {
        return Term::query()->where('ends_on', '>=', $this->today()->toDateString())->get();
    }

    /**
     * The first day of a class that has not been held yet: today, or
     * tomorrow when today's class has already started.
     */
    public function firstOpenDay(int $classId, ?int $termId = null): CarbonImmutable
    {
        $today = $this->today();
        $started = ClassSession::query()
            ->where('dance_class_id', $classId)
            ->when($termId !== null, fn ($q) => $q->where('term_id', $termId))
            ->where('date', $today->toDateString())
            ->where('starts_at', '<=', CarbonImmutable::now())
            ->exists();

        return $started ? $today->addDay() : $today;
    }
}
