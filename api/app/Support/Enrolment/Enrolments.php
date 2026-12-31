<?php

namespace App\Support\Enrolment;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Models\WaitlistEntry;
use App\Support\Attendance\HeldSpots;
use App\Support\Partners\CoupleDates;
use App\Support\Partners\Couples;
use App\Support\Partners\Partings;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Changes to enrolments that keep past classes as they were: a student who
 * leaves or is deactivated mid-term still counts in the classes already held,
 * and only stops counting from the next one. Roles change in RoleChanges.
 */
class Enrolments
{
    public function __construct(
        private readonly SchoolClock $clock,
        private readonly SessionScheduler $scheduler,
        private readonly EnrolmentRules $rules,
        private readonly Couples $couples,
        private readonly CoupleDates $coupleDates,
        private readonly HeldSpots $held,
        private readonly Partings $partings,
    ) {}

    /**
     * Enrol a student. Without a start date, someone added after the term
     * has started joins from the class's next date, so the classes already
     * held stay as they were.
     *
     * @param  array<string, mixed>  $data  role, price_unit, and optionally starts_on, ends_on and from_waitlist
     */
    public function enrol(User $student, DanceClass $class, Term $term, array $data): Enrolment
    {
        return DB::transaction(function () use ($student, $class, $term, $data) {
            // One at a time per student: two sent at once must not both find the class free.
            // And as they are now: another manager may have just deactivated them.
            $student = User::lock($student->id)->findOrFail($student->id);

            return $this->create($student, $class, $term, $data);
        }, attempts: 3);
    }

    /** @param  array<string, mixed>  $data */
    private function create(User $student, DanceClass $class, Term $term, array $data): Enrolment
    {
        $this->rules->assertEnrollable($student);
        $data['role'] = $this->rules->roleFor($class, $data['role'] ?? null);
        $this->rules->assertOffered($term, $data['price_unit'] ?? null);

        if (! array_key_exists('starts_on', $data)) {
            $next = $this->scheduler->firstOpenDay($class->id, $term->id);
            $data['starts_on'] = $next->greaterThan($term->starts_on) && ! $next->greaterThan($term->ends_on) ? $next->toDateString() : null;
        }
        $data = $this->rules->normalisedSpan($data, $term);
        $this->rules->assertSpan($student, $class, $term, $data['starts_on'], $data['ends_on']);

        $enrolment = Enrolment::query()->create(['user_id' => $student->id, 'dance_class_id' => $class->id, 'term_id' => $term->id] + $data);
        $this->held->releaseEnrolled($enrolment);
        // They have the place they were waiting for.
        if (! $enrolment->lastDay()->lessThan($this->clock->today())) {
            WaitlistEntry::query()->where('user_id', $student->id)->where('dance_class_id', $class->id)->delete();
        }

        return $enrolment;
    }

    /**
     * Enrol a student with a partner, both or neither. Whoever is in the
     * class already stays as they are and is only linked.
     *
     * @param  array<string, mixed>  $data  the student's, as for enrol()
     * @param  array<string, mixed>  $partnerData  the partner's
     */
    public function enrolCouple(User $student, User $partner, DanceClass $class, Term $term, array $data, array $partnerData): Enrolment
    {
        return DB::transaction(function () use ($student, $partner, $class, $term, $data, $partnerData) {
            User::lock($student->id, $partner->id);
            $enrolment = $this->couples->enrolmentOf($student->id, $class, $term) ?? $this->enrol($student, $class, $term, $data);
            if (! $this->couples->enrolmentOf($partner->id, $class, $term)) {
                try {
                    $this->enrol($partner, $class, $term, $partnerData);
                } catch (ValidationException $e) {
                    // Say which of the two it is about.
                    throw ValidationException::withMessages(['partner' => $partner->name.': '.$e->getMessage()]);
                }
            }
            $this->couples->link($class, $term, $student, $partner);

            return $enrolment;
        }, attempts: 3);
    }

    /**
     * Move a student to another class: into it from its next date, and out of
     * the old one from its own, keeping how they pay. With $later, the same in
     * the terms after this one where they are in the old class too; a term
     * where they already are in the new class only loses the old one. Their
     * partner stays where they were, and is told.
     *
     * @return array{0: Enrolment, 1: int} the new enrolment, and the later terms changed
     */
    public function move(Enrolment $enrolment, DanceClass $class, ?string $role, bool $later): array
    {
        return DB::transaction(function () use ($enrolment, $class, $role, $later) {
            User::lock($enrolment->user_id);
            // As it is now, not as it was before waiting for another change.
            $enrolment = Enrolment::query()->with(['term', 'user'])->findOrFail($enrolment->id);
            if ($this->isOver($enrolment)) {
                throw ValidationException::withMessages(['dance_class_id' => __('students.enrolment_over')]);
            }
            $next = $later ? $this->inLaterTerms($enrolment) : collect();
            $left = $this->partings->of(collect([$enrolment])->concat($next));
            foreach ($next as $e) {
                $this->remove($e, tell: false);
                if (! $this->couples->enrolmentOf($e->user_id, $class, $e->term)) {
                    $this->enrol($enrolment->user, $class, $e->term, ['role' => $role, 'price_unit' => $this->priceStillOffered($e), 'from_waitlist' => $e->from_waitlist]);
                }
            }

            $until = $enrolment->ends_on?->toDateString();
            $from = $enrolment->starts_on?->greaterThan($this->clock->today()) ? ['starts_on' => $enrolment->starts_on->toDateString()] : [];
            $price = $this->priceStillOffered($enrolment);
            // Out first: the two classes may be at the same time.
            $this->remove($enrolment, tell: false);
            $this->partings->tell($enrolment->user, $left);
            $new = $this->enrol($enrolment->user, $class, $enrolment->term, ['role' => $role, 'price_unit' => $price, 'ends_on' => $until, 'from_waitlist' => $enrolment->from_waitlist] + $from);

            return [$new, $next->count()];
        }, attempts: 3);
    }

    /** The price option they pay, if the term has not dropped it since; null for its default. */
    private function priceStillOffered(Enrolment $enrolment): ?string
    {
        return $enrolment->term->offers($enrolment->price_unit) ? $enrolment->price_unit?->value : null;
    }

    /**
     * The student's enrolments in the same class in the terms after this one.
     *
     * @return Collection<int, Enrolment>
     */
    private function inLaterTerms(Enrolment $enrolment): Collection
    {
        return Enrolment::query()->with('term')
            ->where('user_id', $enrolment->user_id)->where('dance_class_id', $enrolment->dance_class_id)
            ->whereHas('term', fn ($q) => $q->where('starts_on', '>', $enrolment->term->ends_on->toDateString()))
            ->get()->toBase();
    }

    /** Has the student already left: no class of the enrolment is still to come? */
    public function isOver(Enrolment $enrolment): bool
    {
        $enrolment->loadMissing('term');

        return $enrolment->lastDay()->lessThan($this->scheduler->firstOpenDay($enrolment->dance_class_id, $enrolment->term_id));
    }

    /**
     * Take a student out of a class from its next date. An enrolment with no
     * class held yet is deleted; one already over is deleted too, with its past
     * classes, so whoever calls asks first (isOver). Returns the enrolment if it was kept.
     *
     * @param  bool  $tell  tell the partner they had there, who stays: not when both leave
     */
    public function remove(Enrolment $enrolment, bool $tell = true): ?Enrolment
    {
        $enrolment->loadMissing(['term', 'user']);
        $left = $tell ? $this->partings->of(collect([$enrolment])) : collect();
        $next = $this->scheduler->firstOpenDay($enrolment->dance_class_id, $enrolment->term_id);
        $kept = null;
        if ($enrolment->lastDay()->lessThan($next)) {
            $enrolment->delete();
        } else {
            $kept = $this->endBefore($enrolment, $next);
        }
        // Their partner stays, alone.
        $this->coupleDates->trim($enrolment->user_id, $enrolment->dance_class_id, $enrolment->term_id);
        $this->partings->dropRequests(collect([$enrolment]));
        $this->partings->tell($enrolment->user, $left);

        return $kept;
    }

    /**
     * A deactivated student stops counting from their next class: enrolments
     * still running end, ones that have not started go, open spots they took
     * in classes that have not started are given back, and they wait for no class.
     * With the manager who did it, the partners they leave are told: not when an old copy is put back.
     */
    public function stopAll(User $student, ?User $manager = null): void
    {
        DB::transaction(function () use ($student, $manager) {
            User::lock($student->id);
            $enrolments = Enrolment::query()
                ->with('term')
                ->where('user_id', $student->id)
                ->notEndedBy($this->clock->today())
                ->get();
            $left = $this->partings->of($enrolments);
            $enrolments->each(function (Enrolment $e) {
                $next = $this->scheduler->firstOpenDay($e->dance_class_id, $e->term_id);
                if ($e->lastDay()->lessThan($next)) {
                    return; // already over: history
                }
                $this->endBefore($e, $next);
                $this->coupleDates->trim($e->user_id, $e->dance_class_id, $e->term_id);
            });

            if ($manager !== null) {
                $this->partings->dropRequests($enrolments);
                $this->partings->dropAgreed($student);
                $this->partings->tell($student, $left);
            }
            $this->held->release($student->id, $manager?->id);
            WaitlistEntry::query()->where('user_id', $student->id)->delete();
        }, attempts: 3);
    }

    /** Everybody leaves a class that is deactivated, from its next date, and nobody waits for it, or for a partner in it, any more. */
    public function endClass(DanceClass $class): void
    {
        DB::transaction(function () use ($class) {
            User::lock(...$this->running($class)->pluck('user_id')->unique()->all());
            // Read again: while this waited for them, one may have left it or changed role.
            $this->running($class)->each(fn (Enrolment $e) => $this->remove($e, tell: false));
            $this->partings->dropRequestsIn($class);
            WaitlistEntry::query()->where('dance_class_id', $class->id)->delete();
        }, attempts: 3);
    }

    /**
     * Who a class loses if it is deactivated: the enrolments with a date still to come.
     *
     * @return Collection<int, Enrolment>
     */
    public function running(DanceClass $class): Collection
    {
        return Enrolment::query()->with('term')->where('dance_class_id', $class->id)
            ->notEndedBy($this->clock->today())->get()->toBase()
            ->reject(fn (Enrolment $e) => $this->isOver($e))->values();
    }

    /** Ends it the day before, or deletes it (null) when none of its classes was held by then. */
    private function endBefore(Enrolment $enrolment, CarbonImmutable $next): ?Enrolment
    {
        if (! $enrolment->hadClassBefore($next)) {
            $enrolment->delete();

            return null;
        }
        $enrolment->update(['ends_on' => $next->subDay()]);

        return $enrolment;
    }
}
