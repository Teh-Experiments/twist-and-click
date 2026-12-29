<?php

namespace App\Support\Enrolment;

use App\Enums\Role;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * The managers' students list for one term: each student with their classes,
 * absence notices, disciplines and class levels in it, and the disciplines
 * they took in the term before (for who has not renewed).
 */
class StudentList
{
    public function __construct(private readonly SessionScheduler $scheduler) {}

    /** The term that starts last before another one, if any. */
    public function previousTerm(Term $term): ?Term
    {
        return Term::query()->where('starts_on', '<', $term->starts_on->toDateString())->orderByDesc('starts_on')->first();
    }

    /**
     * The enrolments of a term that count. In a term that has ended, every
     * enrolment it had; otherwise only those that have not ended yet.
     *
     * @param  Builder<Enrolment>  $query
     * @return Builder<Enrolment>
     */
    public function inTerm(Builder $query, ?Term $term, ?CarbonImmutable $today = null): Builder
    {
        $today ??= $this->scheduler->today();

        return $query->where('enrolments.term_id', $term?->id)
            ->when($term === null || $term->ends_on->greaterThanOrEqualTo($today), fn ($q) => $q->notEndedBy($today));
    }

    /** @return Collection<int, User> */
    public function students(?Term $term, string $search, ?Term $previous): Collection
    {
        // % and _ are what was typed, not "anything"; "!" because MySQL and SQLite read a backslash differently.
        $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $search).'%';
        $students = User::query()
            ->where('role', Role::Student)
            // Someone whose data was deleted is nobody to look up any more.
            ->whereNull('erased_at')
            ->when($search !== '', fn ($q) => $q->where(fn ($q) => $q
                ->whereRaw("name like ? escape '!'", [$like])
                ->orWhereRaw("email like ? escape '!'", [$like])
                ->orWhereRaw("phone like ? escape '!'", [$like])))
            ->withCount([
                // Their classes: whoever changes role today has two enrolments in one until midnight.
                'enrolments' => fn ($q) => $this->inTerm($q, $term)->select(DB::raw('count(distinct enrolments.dance_class_id)')),
                'absences' => fn ($q) => $q->counting()->whereHas('session', fn ($q) => $q->where('term_id', $term?->id)),
            ])
            ->orderByDesc('active')
            ->orderBy('name')
            ->get();

        $classes = $this->classes($this->inTerm(Enrolment::query(), $term));
        // Those who were in it until its end: the ones a renewal carries over.
        $before = $previous ? $this->classes(Enrolment::query()->where('enrolments.term_id', $previous->id)->toTermEnd()) : null;
        $roles = $this->roles();
        foreach ($students as $student) {
            $student->setAttribute('roles', $roles[$student->id] ?? []);
            $mine = $classes[$student->id] ?? [];
            $student->setAttribute('discipline_ids', self::disciplines($mine));
            $student->setAttribute('class_levels', $mine);
            if ($before !== null) {
                $student->setAttribute('previous_discipline_ids', self::disciplines($before[$student->id] ?? []));
            }
        }

        return $students;
    }

    /**
     * The role each student dances in each discipline, by student id: the one
     * of their latest enrolment there. For the enrolment forms to start from.
     *
     * @return array<int, list<array{discipline_id: int, role: string}>>
     */
    private function roles(): array
    {
        $rows = $this->inTheirLevel(Enrolment::query())
            ->join('terms', 'terms.id', '=', 'enrolments.term_id')
            ->whereNotNull('enrolments.role')
            ->orderBy('terms.starts_on')->orderBy('enrolments.id')
            ->toBase()
            ->get(['enrolments.user_id', 'levels.discipline_id', 'enrolments.role']);

        $latest = [];
        foreach ($rows as $row) {
            $latest[(int) $row->user_id][(int) $row->discipline_id] = ['discipline_id' => (int) $row->discipline_id, 'role' => (string) $row->role];
        }

        return array_map('array_values', $latest);
    }

    /**
     * With the level of each class, and so its discipline, as "levels": as it
     * was at the end of the term when the class has changed it since (HeldDates).
     *
     * @param  Builder<Enrolment>  $enrolments
     * @return Builder<Enrolment>
     */
    private function inTheirLevel(Builder $enrolments): Builder
    {
        $kept = ClassSession::query()->toBase()->from('class_sessions as last')->whereNotNull('kept_level_id')
            ->whereNotExists(fn ($q) => $q->from('class_sessions as later')->whereColumn('later.dance_class_id', 'last.dance_class_id')
                ->whereColumn('later.term_id', 'last.term_id')->whereColumn('later.date', '>', 'last.date'))
            ->select(['dance_class_id', 'term_id', 'kept_level_id']);

        return $enrolments
            ->join('dance_classes', 'dance_classes.id', '=', 'enrolments.dance_class_id')
            ->leftJoinSub($kept, 'kept', fn ($j) => $j->on('kept.dance_class_id', '=', 'enrolments.dance_class_id')->on('kept.term_id', '=', 'enrolments.term_id'))
            ->join('levels', 'levels.id', '=', DB::raw('coalesce(kept.kept_level_id, dance_classes.level_id)'));
    }

    /**
     * @param  list<array{discipline_id: int, name: string}>  $classes
     * @return list<int>
     */
    private static function disciplines(array $classes): array
    {
        return array_values(array_unique(array_column($classes, 'discipline_id')));
    }

    /**
     * Each student's classes, by student id, as their discipline and level:
     * the easiest level first in each discipline, once each.
     *
     * @param  Builder<Enrolment>  $enrolments
     * @return array<int, list<array{discipline_id: int, name: string}>>
     */
    private function classes(Builder $enrolments): array
    {
        $rows = $this->inTheirLevel($enrolments)
            ->distinct()
            ->orderBy('levels.discipline_id')
            ->orderBy('levels.position')
            ->orderBy('levels.name')
            ->toBase()
            ->get(['enrolments.user_id', 'levels.discipline_id', 'levels.name as level', 'levels.position']);

        $classes = [];
        foreach ($rows as $row) {
            $class = ['discipline_id' => (int) $row->discipline_id, 'name' => (string) $row->level];
            $mine = $classes[(int) $row->user_id] ?? [];
            if (! in_array($class, $mine, true)) {
                $classes[(int) $row->user_id] = [...$mine, $class];
            }
        }

        return $classes;
    }
}
