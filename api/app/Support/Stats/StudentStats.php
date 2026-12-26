<?php

namespace App\Support\Stats;

use App\Http\Resources\ClassSummary;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Progress\HistoryEntry;
use App\Support\Progress\StudentHistory;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Collection;

/**
 * The statistics of one student, counted from the same history as their own
 * progress page (StudentHistory): their attendance overall, per class and
 * week by week, and the open spots they covered.
 *
 * @phpstan-type Tally array{sessions: int, absences: int, in_time: int, late: int, attendance: float|null}
 */
class StudentStats
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly Absences $absences,
    ) {}

    /**
     * In one term, or in every term with null.
     *
     * @return array<string, mixed>
     */
    public function of(User $student, ?Term $term): array
    {
        $history = StudentHistory::of($student, $term);

        return [
            'term' => $term ? ['id' => $term->id, 'name' => $term->name] : null,
            'student' => ['id' => $student->id, 'name' => $student->name, 'active' => (bool) $student->active],
            'totals' => $this->tally($history->classes()) + ['spots_taken' => $history->spots()->count()],
            'classes' => $this->classes($history),
            'weeks' => $this->weeks($history),
            'spots' => $this->spots($history),
            // The school's limit and how many of it they have used in the term (future notices too).
            'absence_limit' => $term ? $this->absences->limitFor($student, $term) : null,
        ];
    }

    /**
     * One row per class they were in, with their role in its latest enrolment.
     *
     * @return list<array<string, mixed>>
     */
    private function classes(StudentHistory $history): array
    {
        $held = $history->classes()->groupBy(fn (HistoryEntry $e) => $e->danceClass()->id);

        return $history->enrolments
            ->sortBy(fn (Enrolment $e) => [$e->term->starts_on->toDateString(), $e->starts_on?->toDateString() ?? ''])
            ->groupBy('dance_class_id')
            ->map(fn (Collection $mine, int $classId) => [
                'class' => ClassSummary::in($mine->last()->danceClass, $mine->last()->term),
                'role' => $mine->last()->role?->value,
                'terms' => $mine->pluck('term.name')->unique()->values()->all(),
            ] + $this->tally($held->get($classId, collect())))
            ->sortBy(fn (array $r) => [$r['class']['weekday'], $r['class']['starts_at']])
            ->values()->all();
    }

    /**
     * Week by week, with the open spots they took beside their own attendance.
     *
     * @return list<array<string, mixed>>
     */
    private function weeks(StudentHistory $history): array
    {
        $classes = $history->classes()->groupBy(fn (HistoryEntry $e) => $e->week());
        $spots = $history->spots()->countBy(fn (HistoryEntry $e) => $e->week());

        return $classes->keys()->merge($spots->keys())->unique()->sort()
            ->map(fn (string $week) => ['week' => $week, 'spots' => $spots->get($week, 0)] + $this->tally($classes->get($week, collect())))
            ->values()->all();
    }

    /**
     * The open spots they covered, latest first.
     *
     * @return list<array<string, mixed>>
     */
    private function spots(StudentHistory $history): array
    {
        $tz = $this->scheduler->timezone();

        return $history->spots()->map(fn (HistoryEntry $e) => $e->claim)->filter()
            ->sortByDesc(fn (SpotClaim $c) => $c->session->starts_at)
            ->map(fn (SpotClaim $c) => [
                'id' => $c->id,
                'session_id' => $c->class_session_id,
                'date' => $c->session->date->toDateString(),
                'start' => $c->session->starts_at->setTimezone($tz)->format('H:i'),
                'class' => ClassSummary::of($c->session->danceClass),
                'role' => $c->role->value,
            ])->values()->all();
    }

    /**
     * @param  Collection<int, HistoryEntry>  $classes  their classes already held
     * @return Tally
     */
    private function tally(Collection $classes): array
    {
        $absences = $classes->map(fn (HistoryEntry $e) => $e->absence)->filter();
        $late = $absences->where('late', true)->count();
        $sessions = $classes->count();

        return [
            'sessions' => $sessions,
            'absences' => $absences->count(),
            'in_time' => $absences->count() - $late,
            'late' => $late,
            'attendance' => $sessions ? round(($sessions - $absences->count()) / $sessions, 4) : null,
        ];
    }
}
