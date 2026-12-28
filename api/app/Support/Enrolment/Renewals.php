<?php

namespace App\Support\Enrolment;

use App\Http\Resources\ClassSummary;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Partners\Couples;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Copies enrolments from one term into another: of students who are still
 * active and were in the class until that term ended, in classes that still
 * run. The manager sees who would be enrolled first and picks the students.
 *
 * @phpstan-type Skipped array{name: string, class: string, reason: string}
 */
class Renewals
{
    public function __construct(private readonly Couples $couples, private readonly Enrolments $enrolments) {}

    /**
     * The students with something to copy, by name, and whether each has
     * signed up for the new term already (in any class, but for a place given
     * from a waiting list).
     *
     * @return array{term_empty: bool, students: list<array{id: int, name: string, renewed: bool, classes: list<array{class: ClassSummary, role: string|null}>}>}
     */
    public function preview(Term $from, Term $to): array
    {
        $there = Enrolment::query()->where('term_id', $to->id)->get(['user_id', 'dance_class_id', 'from_waitlist']);
        $renewed = $there->where('from_waitlist', false)->pluck('user_id')->flip();
        $taken = $there->map(fn (Enrolment $e) => $this->key($e))->flip();

        $students = $this->copyable($from->id)
            ->with(['user', 'danceClass.discipline', 'danceClass.level', 'danceClass.room'])->get()
            // One whose class was deleted since the line above read it, or in the new term already.
            ->reject(fn (Enrolment $e) => $e->danceClass === null || $taken->has($this->key($e)))
            ->groupBy('user_id')
            ->map(fn (Collection $mine) => [
                'id' => $mine->first()->user_id,
                'name' => $mine->first()->user->name,
                'renewed' => $renewed->has($mine->first()->user_id),
                'classes' => $mine->sortBy(fn (Enrolment $e) => [$e->danceClass->weekday, $e->danceClass->starts_at])
                    ->map(fn (Enrolment $e) => ['class' => ClassSummary::of($e->danceClass), 'role' => $e->role?->value])->values()->all(),
            ])
            ->sortBy('name', SORT_NATURAL | SORT_FLAG_CASE)->values()->all();

        return ['term_empty' => $there->isEmpty(), 'students' => $students];
    }

    /**
     * Enrols them as a manager would one by one, with the same checks: into a
     * term already running, from the class's next date on. Whoever is in the
     * class in the new term already is left as they are, and whoever may not
     * be enrolled is skipped, saying why. A couple goes on as a couple when
     * both are in it.
     *
     * @param  list<int>|null  $classIds  only these classes
     * @param  list<int>|null  $studentIds  only these students
     * @return array{created: int, students: int, skipped: list<Skipped>}
     */
    public function copy(int $fromTermId, Term $to, ?array $classIds = null, ?array $studentIds = null): array
    {
        return DB::transaction(function () use ($fromTermId, $to, $classIds, $studentIds) {
            $asked = fn () => $this->copyable($fromTermId)
                ->when($classIds !== null, fn ($q) => $q->whereIn('dance_class_id', $classIds))
                ->when($studentIds !== null, fn ($q) => $q->whereIn('user_id', $studentIds));
            User::lock(...$asked()->distinct()->pluck('user_id')->all());
            // Read once they are held: while this waited, one may have left a class.
            $old = $asked()->with(['user', 'danceClass.discipline', 'danceClass.level'])
                ->orderBy('user_id')->orderBy('id')->get();
            $taken = Enrolment::query()->where('term_id', $to->id)->get(['user_id', 'dance_class_id'])
                ->map(fn (Enrolment $e) => $this->key($e))->flip();

            $enrolled = [];
            $skipped = [];
            foreach ($old->reject(fn (Enrolment $e) => $taken->has($this->key($e))) as $e) {
                try {
                    $this->enrolments->enrol($e->user, $e->danceClass, $to, [
                        'role' => $e->role?->value,
                        // The same price option, if the new term offers it.
                        'price_unit' => $to->offers($e->price_unit) ? $e->price_unit?->value : null,
                    ]);
                    $enrolled[] = $e->user_id;
                } catch (ValidationException $refused) {
                    $skipped[] = [
                        'name' => $e->user->name,
                        'class' => $e->danceClass->title(),
                        'reason' => $refused->getMessage(),
                    ];
                }
            }
            $this->couples->copy($fromTermId, $to, $classIds, $studentIds);

            return ['created' => count($enrolled), 'students' => count(array_unique($enrolled)), 'skipped' => $skipped];
        }, attempts: 3);
    }

    /** @return Builder<Enrolment> */
    private function copyable(int $termId): Builder
    {
        return Enrolment::query()
            ->where('term_id', $termId)
            ->toTermEnd()
            ->whereHas('user', fn ($q) => $q->where('active', true))
            ->whereHas('danceClass', fn ($q) => $q->where('active', true));
    }

    private function key(Enrolment $e): string
    {
        return $e->user_id.'-'.$e->dance_class_id;
    }
}
