<?php

namespace App\Support\Partners;

use App\Enums\DanceRole;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Students enrolled with a partner. A couple is two students linked in one
 * class for one term, so each can have another partner in another class, or
 * none. Both must be in the class, in roles that go together (one leads and
 * the other follows; someone with both roles goes with anyone), and each has
 * one partner at a time there. Like enrolments, a link starts and ends with
 * the class's next date, so classes already held keep the partner they had.
 */
class Couples
{
    public function __construct(private readonly SchoolClock $clock, private readonly SessionScheduler $scheduler) {}

    /** Link two students of a class from its next date on. */
    public function link(DanceClass $class, Term $term, User $one, User $other): ClassCouple
    {
        $this->refuseIf(! $class->discipline->partnered, 'couples.not_partnered');
        $this->refuseIf($one->is($other), 'couples.same_student');

        return DB::transaction(function () use ($class, $term, $one, $other) {
            // One link at a time per student: two managers linking the same
            // student at once must not both succeed.
            [$first, $second] = User::lock($one->id, $other->id)->values()->all();
            $mine = $this->enrolmentOf($first->id, $class, $term) ?? $this->notInClass($first);
            $theirs = $this->enrolmentOf($second->id, $class, $term) ?? $this->notInClass($second);
            // Enrolled before the discipline had roles.
            $this->refuseIf($mine->role === null, 'couples.no_role', ['name' => $first->name]);
            $this->refuseIf($theirs->role === null, 'couples.no_role', ['name' => $second->name]);
            $this->refuseIf(! $mine->role->fits($theirs->role), 'couples.roles', ['one' => $first->name, 'other' => $second->name]);

            $from = $this->nextDay($class->id, $term)->max($mine->firstDay())->max($theirs->firstDay());
            $to = $mine->lastDay()->min($theirs->lastDay());
            $this->refuseIf($from->greaterThan($to), 'couples.no_shared_dates', ['one' => $first->name, 'other' => $second->name]);
            foreach ([$first, $second] as $student) {
                $taken = $this->ofStudent($student->id, $class->id, $term->id)->contains(fn (ClassCouple $c) => $c->overlaps($from, $to));
                $this->refuseIf($taken, 'couples.has_partner', ['name' => $student->name]);
            }

            // What either had asked there is settled; whoever asked them can only be told no.
            PartnerRequest::query()->where('dance_class_id', $class->id)->where('term_id', $term->id)
                ->whereIn('user_id', [$first->id, $second->id])->delete();

            return ClassCouple::query()->create([
                'dance_class_id' => $class->id, 'term_id' => $term->id,
                'first_user_id' => $first->id, 'second_user_id' => $second->id,
                'starts_on' => $from->equalTo($term->starts_on) ? null : $from,
                'ends_on' => $to->equalTo($term->ends_on) ? null : $to,
            ]);
        }, attempts: 3);
    }

    /** Both stay in the class, each on their own from its next date. With no class held together, they were never a couple there. */
    public function unlink(ClassCouple $couple): void
    {
        DB::transaction(function () use ($couple) {
            User::lock($couple->first_user_id, $couple->second_user_id);
            $couple = ClassCouple::query()->findOrFail($couple->id);
            $next = $this->nextDay($couple->dance_class_id, $couple->term);
            if (! $couple->hadClassBefore($next)) {
                $couple->delete();
            } else {
                $couple->update(['ends_on' => $couple->lastDay()->min($next->subDay()), 'unlinked' => true]);
            }
        }, attempts: 3);
    }

    /** Refuse a new role that does not go with the student's partner. */
    public function assertFits(Enrolment $enrolment, ?string $role): void
    {
        $partner = $role === null ? null : $this->partnerEnrolment($enrolment);
        if ($partner && $partner->role && ! DanceRole::from($role)->fits($partner->role)) {
            throw ValidationException::withMessages(['role' => __('couples.role_clash', ['name' => $partner->user->name])]);
        }
    }

    /** The current or coming enrolment of this student's partner in the class, if they have one. */
    public function partnerEnrolment(Enrolment $enrolment): ?Enrolment
    {
        $this->attach(collect([$enrolment]));
        $couple = $enrolment->couple;

        return $couple ? $this->enrolmentOf($couple->partnerIdOf($enrolment->user_id), $couple->danceClass, $couple->term) : null;
    }

    /**
     * The two students' enrolments, the first one's first.
     *
     * @return array{0: Enrolment, 1: Enrolment}
     */
    public function enrolmentsOf(ClassCouple $couple): array
    {
        return [
            $this->enrolmentOf($couple->first_user_id, $couple->danceClass, $couple->term) ?? $this->notInClass($couple->first),
            $this->enrolmentOf($couple->second_user_id, $couple->danceClass, $couple->term) ?? $this->notInClass($couple->second),
        ];
    }

    /** A student's enrolment that still counts from the class's next date on, the soonest one. */
    public function enrolmentOf(int $userId, DanceClass $class, Term $term): ?Enrolment
    {
        $next = $this->nextDay($class->id, $term);

        return $this->enrolments($userId, $class->id, $term->id)->first(fn (Enrolment $e) => ! $e->lastDay()->lessThan($next));
    }

    /**
     * Gives each enrolment its couple (see EnrolmentResource): the one that
     * runs now or comes next, or that ran to the end of a past term.
     *
     * @template T of Collection<int, Enrolment>
     *
     * @param  T  $enrolments
     * @return T
     */
    public function attach(Collection $enrolments): Collection
    {
        $couples = ClassCouple::query()->with(['term', 'first:id,name', 'second:id,name'])
            ->whereIn('dance_class_id', $enrolments->pluck('dance_class_id')->unique())
            ->whereIn('term_id', $enrolments->pluck('term_id')->unique())
            ->get()
            ->filter(fn (ClassCouple $c) => ! $c->lastDay()->lessThan($this->clock->referenceDay($c->term)))
            ->sortBy(fn (ClassCouple $c) => $c->firstDay()->toDateString());
        foreach ($enrolments as $e) {
            $e->setRelation('couple', $couples->first(fn (ClassCouple $c) => $c->has($e->user_id)
                && $c->dance_class_id === $e->dance_class_id && $c->term_id === $e->term_id
                && $e->overlaps($c->firstDay(), $c->lastDay())));
        }

        return $enrolments;
    }

    /**
     * Who is a couple in each session, on its date.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return array<int, Collection<int, ClassCouple>> by session id
     */
    public function on(Collection $sessions, ?int $userId = null): array
    {
        $couples = $sessions->isEmpty() ? collect() : ClassCouple::query()->with(['first', 'second'])
            ->when($userId, fn ($q) => $q->withStudent($userId))
            ->whereIn('dance_class_id', $sessions->pluck('dance_class_id')->unique())
            ->whereIn('term_id', $sessions->pluck('term_id')->unique())
            ->get();

        return $sessions->mapWithKeys(fn (ClassSession $s) => [$s->id => $couples->filter(fn (ClassCouple $c) => $c->includes($s))->values()])->all();
    }

    /** @return array<int, int> couples in each class now or coming, by class id */
    public function countByClass(Term $term): array
    {
        return ClassCouple::query()->where('term_id', $term->id)->notEndedBy($this->clock->referenceDay($term))
            ->pluck('dance_class_id')->countBy()->all();
    }

    /**
     * Couples that lasted to the end of a term go on in the next one, when
     * both students are in the class there and neither has a partner yet.
     *
     * @param  list<int>|null  $classIds
     * @param  list<int>|null  $studentIds  only couples with one of them
     */
    public function copy(int $fromTermId, Term $to, ?array $classIds = null, ?array $studentIds = null): void
    {
        ClassCouple::query()->with(['danceClass.discipline', 'first', 'second'])
            ->where('term_id', $fromTermId)->toTermEnd()
            ->when($classIds !== null, fn ($q) => $q->whereIn('dance_class_id', $classIds))
            ->get()
            ->when($studentIds !== null, fn ($couples) => $couples->filter(
                fn (ClassCouple $c) => array_intersect([$c->first->id, $c->second->id], $studentIds) !== [],
            ))
            ->each(function (ClassCouple $old) use ($to) {
                try {
                    $this->link($old->danceClass, $to, $old->first, $old->second);
                } catch (ValidationException) {
                    // One did not renew, changed role or already has a partner: they go on alone.
                }
            });
    }

    /**
     * A couple just linked goes on in the terms after this one that both had
     * already signed up for, as it does when they sign up later.
     */
    public function goOn(DanceClass $class, Term $term, int $studentId): void
    {
        $from = $term;
        foreach (Term::query()->where('starts_on', '>', $term->ends_on->toDateString())->orderBy('starts_on')->get() as $next) {
            $this->copy($from->id, $next, [$class->id], [$studentId]);
            $from = $next;
        }
    }

    /**
     * Whether these classes have couples still to dance there, or somebody
     * asking for a partner.
     *
     * @param  Collection<int, DanceClass>  $classes
     */
    public function anyIn(Collection $classes): bool
    {
        $classIds = $classes->pluck('id');
        $today = $this->clock->today();
        $terms = Term::query()->where('ends_on', '>=', $today->toDateString())->pluck('id');

        return PartnerRequest::query()->open()->whereIn('dance_class_id', $classIds)->whereIn('term_id', $terms)->exists()
            || ClassCouple::query()->with('term')->whereIn('dance_class_id', $classIds)->whereIn('term_id', $terms)
                ->notEndedBy($today)->get()
                // One unlinked after today's class ends today.
                ->contains(fn (ClassCouple $c) => ! $c->lastDay()->lessThan($this->nextDay($c->dance_class_id, $c->term)));
    }

    /** A class with couples can't move to a discipline danced alone. */
    public function refuseAlone(DanceClass $class): void
    {
        if ($class->isDirty('discipline_id') && ! $class->discipline()->value('partnered') && $this->anyIn(collect([$class]))) {
            throw ValidationException::withMessages(['discipline_id' => __('school.class_has_partners')]);
        }
    }

    /** The first day of the term a change to the class can count from. */
    public function nextDay(int $classId, Term $term): CarbonImmutable
    {
        return $this->scheduler->firstOpenDay($classId, $term->id)->max($term->starts_on);
    }

    /** @return Collection<int, Enrolment> the student's in a class and term, the earliest first */
    public function enrolments(int $userId, int $classId, int $termId): Collection
    {
        return Enrolment::query()->with(['term', 'user'])
            ->where('user_id', $userId)->where('dance_class_id', $classId)->where('term_id', $termId)
            ->get()->sortBy(fn (Enrolment $e) => $e->firstDay()->toDateString())->values();
    }

    /** @return Collection<int, ClassCouple> the student's links in a class and term */
    public function ofStudent(int $userId, int $classId, int $termId): Collection
    {
        return ClassCouple::query()->with('term')->withStudent($userId)
            ->where('dance_class_id', $classId)->where('term_id', $termId)->get();
    }

    private function notInClass(User $student): never
    {
        throw ValidationException::withMessages(['partner' => __('couples.not_in_class', ['name' => $student->name])]);
    }

    /** @param  array<string, string>  $with */
    private function refuseIf(bool $wrong, string $why, array $with = []): void
    {
        if ($wrong) {
            throw ValidationException::withMessages(['partner' => __($why, $with)]);
        }
    }
}
