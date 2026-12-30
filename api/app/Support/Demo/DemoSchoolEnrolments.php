<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\RenewalAnswer;
use App\Models\Term;
use App\Models\User;
use App\Support\Demo\Schools\DemoSchoolProfile;
use Illuminate\Support\Collection;

/** Who takes which class in the example school's current term. */
class DemoSchoolEnrolments
{
    /**
     * @param  Collection<int, User>  $students
     * @param  User|null  $star  the student who can log in
     */
    public function create(Collection $students, Term $term, DemoSchoolProfile $school, ?User $star): void
    {
        $school->enrolsByLevel() ? $this->spread($students, $term, $school, $star) : $this->fill($students, $term, $school);
    }

    /**
     * Renewals under way: about two in three students already in the next
     * term, and some of the rest marked as going on or leaving, so the guide
     * to change terms has a bit of everything.
     */
    public function renew(Term $term): void
    {
        $next = $term->next();
        $userRow = DemoRows::of(User::class);
        Enrolment::query()->where('term_id', $term->id)->toTermEnd()->get()
            ->filter(fn (Enrolment $e) => crc32('renew-'.$userRow[$e->user_id]) % 3 !== 0)
            ->each(fn (Enrolment $e) => $next?->enrolments()->create($e->only(['user_id', 'dance_class_id', 'role', 'price_unit'])));
        Enrolment::query()->where('term_id', $term->id)->toTermEnd()->distinct()->pluck('user_id')
            ->filter(fn (int $id) => crc32('renew-'.$userRow[$id]) % 3 === 0 && crc32('answer-'.$userRow[$id]) % 2 === 0)
            ->each(fn (int $id) => RenewalAnswer::query()->create([
                'term_id' => $term->id, 'user_id' => $id, 'going_on' => crc32('stays-'.$userRow[$id]) % 3 !== 0,
            ]));
    }

    /**
     * A small school: fills this term's classes, a little unbalanced on purpose.
     *
     * @param  Collection<int, User>  $students
     */
    private function fill(Collection $students, Term $term, DemoSchoolProfile $school): void
    {
        $row = DemoRows::of(DanceClass::class);
        $userRow = DemoRows::of(User::class);

        DanceClass::query()->with('discipline')->get()->each(function (DanceClass $class, int $i) use ($students, $term, $row, $userRow, $school) {
            $partnered = $class->discipline->partnered;
            // The same mix every time: sorted by a hash of class and student.
            $students->sortBy(fn (User $s) => crc32($row[$class->id].'-'.$userRow[$s->id]))->take(8 + $i)->values()->each(
                function (User $student, int $n) use ($class, $term, $partnered, $school) {
                    $alreadyThatDay = Enrolment::query()->where('user_id', $student->id)->where('term_id', $term->id)
                        ->whereHas('danceClass', fn ($q) => $q->where('weekday', $class->weekday))->exists();
                    if ($alreadyThatDay) {
                        return;
                    }
                    Enrolment::query()->create([
                        'user_id' => $student->id,
                        'dance_class_id' => $class->id,
                        'term_id' => $term->id,
                        'role' => $partnered ? ($n % 9 === 8 ? DanceRole::Both : ($n % 2 ? DanceRole::Leader : DanceRole::Follower)) : null,
                        // About one in four pays at once.
                        'price_unit' => $n % 4 === 3 ? $school->payAtOnce() : null,
                    ]);
                },
            );
        });
    }

    /**
     * A bigger school: each student takes one, two or three classes a week
     * on different days, near their own level in each style (some are
     * beginners, some advanced), in one role for each partnered style; no
     * class takes more than its room fits.
     *
     * @param  Collection<int, User>  $students
     */
    private function spread(Collection $students, Term $term, DemoSchoolProfile $school, ?User $star): void
    {
        $classes = DanceClass::query()->with(['discipline', 'level', 'room'])->orderBy('id')->get();
        $top = $classes->groupBy('discipline_id')->map(fn ($c) => max(1, $c->max(fn (DanceClass $x) => $x->level->position) - 1));
        $row = DemoRows::of(DanceClass::class);
        $userRow = DemoRows::of(User::class);
        $size = [];

        foreach ($students as $student) {
            $u = $userRow[$student->id];
            $hash = crc32('spread-'.$u);
            // 40% one class, 40% two, 20% three; the student who can log in takes two.
            $want = $student->is($star) ? 2 : [1, 1, 2, 2, 3][$hash % 5];
            // Where they are, from 0 (just started) to 1 (the top level).
            $skill = ($hash >> 4) % 100 / 100;
            $leads = ($hash >> 12) % 9;
            $picked = $classes
                ->filter(fn (DanceClass $c) => ($size[$c->id] ?? 0) < min($c->room->capacity ?? 20, 16))
                ->sortBy(function (DanceClass $c) use ($skill, $top, $row, $u, $school) {
                    $open = in_array($c->level->name, $school->openLevels(), true);
                    $place = $open ? $skill : ($c->level->position - 1) / $top[$c->discipline_id];

                    return abs($place - $skill) + (crc32($row[$c->id].'/'.$u) % 100) / 400;
                })
                ->unique(fn (DanceClass $c) => $c->weekday)
                ->take($want);
            foreach ($picked as $c) {
                $size[$c->id] = ($size[$c->id] ?? 0) + 1;
                Enrolment::query()->create([
                    'user_id' => $student->id,
                    'dance_class_id' => $c->id,
                    'term_id' => $term->id,
                    'role' => $c->discipline->partnered ? ($leads === 0 ? DanceRole::Both : ($leads % 2 ? DanceRole::Leader : DanceRole::Follower)) : null,
                    'price_unit' => ($hash >> 8) % 4 === 3 ? $school->payAtOnce() : null,
                ]);
            }
        }
    }
}
