<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Models\WaitlistEntry;
use Illuminate\Support\Collection;

/** Who waits for a place in the example school's fullest class. */
class DemoSchoolWaitlist
{
    private const WAITING = 3;

    /**
     * Not the student who can log in: they find a full class to wait for.
     *
     * @param  Collection<int, User>  $students
     */
    public function create(Collection $students, Term $current, ?User $star): void
    {
        $in = Enrolment::query()->where('term_id', $current->id)->toTermEnd()->get()->groupBy('dance_class_id');
        $class = DanceClass::query()->with(['discipline', 'room'])->where('active', true)->orderBy('id')->get()
            ->filter(fn (DanceClass $c) => $c->room->capacity !== null && count($in[$c->id] ?? []) >= $c->room->capacity)
            ->sortByDesc(fn (DanceClass $c) => count($in[$c->id]))->first();
        if (! $class) {
            return;
        }

        $students->reject(fn (User $s) => ! $s->active || $star?->is($s) || $in[$class->id]->contains('user_id', $s->id))
            ->take(self::WAITING)->values()->each(function (User $student, int $i) use ($class) {
                $since = now()->subDays(9 - 3 * $i);
                (new WaitlistEntry)->forceFill([
                    'user_id' => $student->id,
                    'dance_class_id' => $class->id,
                    'role' => $class->discipline->partnered ? ($i % 2 ? DanceRole::Leader : DanceRole::Follower) : null,
                    'when_full' => true,
                    // The last one asked at the school.
                    'by_school' => $i === self::WAITING - 1,
                    'created_at' => $since,
                    'updated_at' => $since,
                ])->save();
            });
    }
}
