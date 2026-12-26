<?php

namespace App\Support\Enrolment;

use App\Enums\PriceUnit;
use App\Enums\Role;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\HeldSpots;
use App\Support\Mail\SchoolMail;
use App\Support\Schedule\ClassTimes;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

/** What an enrolment must meet: who, in which role, on which dates and at which price. */
class EnrolmentRules
{
    public function __construct(private readonly HeldSpots $held) {}

    /** Only active students can be put in a class. */
    public function assertEnrollable(User $student): void
    {
        if ($student->role !== Role::Student || ! $student->active) {
            throw ValidationException::withMessages(['user_id' => __('students.not_enrollable')]);
        }
    }

    /** A price option must be one the term offers; empty is its default. */
    public function assertOffered(Term $term, ?string $unit): void
    {
        if ($unit !== null && ! $term->offers(PriceUnit::from($unit))) {
            throw ValidationException::withMessages(['price_unit' => __('school.price_not_offered', ['term' => $term->name])]);
        }
    }

    /** Partnered classes need a role; individual ones have none. */
    public function roleFor(DanceClass $class, ?string $role): ?string
    {
        if (! $class->discipline->partnered) {
            return null;
        }
        if ($role === null) {
            throw ValidationException::withMessages(['role' => __('students.role_required')]);
        }

        return $role;
    }

    /**
     * Dates inside the term, in order. A start on the term's first day or an
     * end on its last is stored as empty, which means the same.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function normalisedSpan(array $data, Term $term): array
    {
        $from = $data['starts_on'] ?? null;
        $to = $data['ends_on'] ?? null;
        $first = $term->starts_on->toDateString();
        $last = $term->ends_on->toDateString();

        foreach (['starts_on' => $from, 'ends_on' => $to] as $field => $day) {
            if ($day !== null && ($day < $first || $day > $last)) {
                throw ValidationException::withMessages([$field => __('students.date_outside_term', ['term' => $term->name])]);
            }
        }
        if ($from !== null && $to !== null && $from > $to) {
            throw ValidationException::withMessages(['ends_on' => __('students.ends_before_start')]);
        }

        $data['starts_on'] = $from === $first ? null : $from;
        $data['ends_on'] = $to === $last ? null : $to;

        return $data;
    }

    /**
     * The student is not in this class already on those dates, and has no
     * other class, nor a spot they took, at the same time then.
     */
    public function assertSpan(User $student, DanceClass $class, Term $term, ?string $from, ?string $to, ?Enrolment $ignore = null): void
    {
        $from = CarbonImmutable::parse($from ?? $term->starts_on);
        $to = CarbonImmutable::parse($to ?? $term->ends_on);

        $others = Enrolment::query()
            ->with(['term', 'danceClass.discipline', 'danceClass.level'])
            ->where('user_id', $student->id)
            ->where('term_id', $term->id)
            ->when($ignore, fn ($q) => $q->whereKeyNot($ignore->id))
            ->get()
            ->filter(fn (Enrolment $e) => $e->overlaps($from, $to));

        if ($others->contains('dance_class_id', $class->id)) {
            throw ValidationException::withMessages(['user_id' => __('students.already_enrolled')]);
        }

        // A deactivated class has no dates left to clash with.
        foreach ($others->map->danceClass->where('active', true) as $other) {
            $time = ClassTimes::clash($class, $other, sameRoom: false, from: $from->toDateString(), to: $to->toDateString());
            if ($time !== null) {
                throw ValidationException::withMessages(['dance_class_id' => __('students.time_clash', [
                    'class' => $other->title(),
                    'time' => $time,
                ])]);
            }
        }

        if ($held = $this->held->clashing($student->id, $class, $from, $to)) {
            throw ValidationException::withMessages(['dance_class_id' => __('students.spot_clash', [
                'class' => $held->danceClass->title(),
                'date' => SchoolMail::day($held->date, null, 'D MMMM'),
            ])]);
        }
    }
}
