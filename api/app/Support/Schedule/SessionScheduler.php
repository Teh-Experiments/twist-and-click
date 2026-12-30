<?php

namespace App\Support\Schedule;

use App\Enums\CancelReason;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Holiday;
use App\Models\Term;
use Carbon\CarbonImmutable;
use Carbon\CarbonPeriod;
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
    public function __construct(private readonly RemovedDates $removed, private readonly SchoolClock $clock) {}

    /** Rebuilds future sessions of one class in every current or future term. */
    public function syncClass(DanceClass $class): void
    {
        DB::transaction(function () use ($class) {
            $holidays = Holiday::query()->get()->toBase();
            foreach ($this->openTerms() as $term) {
                $this->sync($class, $term, $holidays);
            }
        });
    }

    /** Rebuilds future sessions of every class in one term. */
    public function syncTerm(Term $term): void
    {
        DB::transaction(function () use ($term) {
            $holidays = Holiday::query()->get()->toBase();
            DanceClass::query()->each(fn (DanceClass $class) => $this->sync($class, $term, $holidays, studentsToo: true));
        });
    }

    /** Rebuilds every future session, e.g. after the school's time zone changes. */
    public function syncAll(): void
    {
        DB::transaction(function () {
            $holidays = Holiday::query()->get()->toBase();
            foreach ($this->openTerms() as $term) {
                DanceClass::query()->each(fn (DanceClass $class) => $this->sync($class, $term, $holidays));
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
        $holidays = Holiday::query()->get()->toBase();
        ClassSession::query()
            ->where('starts_at', '>', CarbonImmutable::now())
            ->whereBetween('date', [$from->toDateString(), $to->toDateString()])
            ->where(fn ($q) => $q->whereNull('cancel_reason')->orWhere('cancel_reason', CancelReason::Holiday))
            ->each(function (ClassSession $session) use ($holidays) {
                $session->fill($this->holidayState($session->date, $holidays))->save();
            });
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

    /**
     * @param  Collection<int, Holiday>  $holidays
     * @param  bool  $studentsToo  their notices for a date that goes come back with it
     */
    private function sync(DanceClass $class, Term $term, Collection $holidays, bool $studentsToo = false): void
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
                $session->fill($this->holidayState($date, $holidays));
            }
            $was = $session->exists ? null : $before->get($key);
            $was === null ? $session->save() : $this->removed->restore($session, $was);
        }

        $gone = $existing->except(array_keys($keep));
        $this->removed->keep($class, $gone->values(), $studentsToo, $this->clock->today());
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
            ->where('date', '>=', $this->clock->today()->toDateString())
            ->get()
            ->toBase() // a plain collection: Eloquent's except() works on primary keys
            ->keyBy(fn (ClassSession $s) => $s->date->toDateString())
            ->partition(fn (ClassSession $s) => $s->starts_at->lessThanOrEqualTo($now));
        $first = $held->isEmpty() ? $this->clock->today() : $this->clock->today()->addDay();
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
        return $this->clock->at($date, $class->timesOn($date)->starts_at)->greaterThan($now);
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
        $start = $this->clock->at($date, $session->own_starts_at ?? $times->starts_at);
        $roomId = $session->own_room_id ?? $times->room_id;

        return [
            'starts_at' => $start->utc(),
            'ends_at' => $start->addMinutes($session->own_duration_minutes ?? $times->duration_minutes)->utc(),
            'room_id' => $roomId === $class->room_id ? null : $roomId,
        ];
    }

    /**
     * @param  Collection<int, Holiday>  $holidays
     * @return array<string, mixed>
     */
    private function holidayState(CarbonImmutable $date, Collection $holidays): array
    {
        $holiday = $holidays->first(fn (Holiday $h) => $h->covers($date));

        return $holiday
            ? ['status' => SessionStatus::Cancelled, 'cancel_reason' => CancelReason::Holiday, 'holiday_id' => $holiday->id]
            : ['status' => SessionStatus::Scheduled, 'cancel_reason' => null, 'holiday_id' => null];
    }

    /** @return Collection<int, Term> */
    private function openTerms(): Collection
    {
        return Term::query()->where('ends_on', '>=', $this->clock->today()->toDateString())->get();
    }

    /**
     * The first day of a class that has not been held yet: today, or
     * tomorrow when today's class has already started.
     */
    public function firstOpenDay(int $classId, ?int $termId = null): CarbonImmutable
    {
        $today = $this->clock->today();
        $started = ClassSession::query()
            ->where('dance_class_id', $classId)
            ->when($termId !== null, fn ($q) => $q->where('term_id', $termId))
            ->where('date', $today->toDateString())
            ->where('starts_at', '<=', CarbonImmutable::now())
            ->exists();

        return $started ? $today->addDay() : $today;
    }
}
