<?php

namespace App\Http\Controllers\Manager;

use App\Enums\DanceRole;
use App\Enums\NoticeGroup;
use App\Enums\PriceUnit;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Http\Resources\EnrolmentResource;
use App\Mail\MovedToClass;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\HeldSpots;
use App\Support\Enrolment\ClassLimits;
use App\Support\Enrolment\EnrolmentRules;
use App\Support\Enrolment\Enrolments;
use App\Support\Enrolment\RoleChanges;
use App\Support\Mail\SchoolMail;
use App\Support\Partners\CoupleDates;
use App\Support\Partners\Couples;
use App\Support\Push\Notices;
use App\Support\Schedule\SessionScheduler;
use App\Support\Waitlist\Places;
use App\Support\Waitlist\Waitlist;
use App\Support\Waitlist\WaitlistOverview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Which students are in which class, per term, between which dates, and in which role. */
class EnrolmentController extends Controller
{
    public function __construct(
        private readonly Enrolments $enrolments,
        private readonly SessionScheduler $scheduler,
        private readonly EnrolmentRules $rules,
        private readonly Couples $couples,
        private readonly CoupleDates $coupleDates,
    ) {}

    /**
     * Every class with its numbers for one term: the students in it today
     * (or on the term's first or last day when it has not started or is over),
     * plus those starting later, how many of them are couples, how many more
     * wait for a place, how many it takes in that term (its capacity), and how
     * many are expected to go on from the term before and are not enrolled yet.
     *
     * @response array{
     *   term: array{
     *     id: int,
     *     name: string,
     *     starts_on: string,
     *     ends_on: string,
     *     period: 'monthly'|'bimonthly'|'quarterly',
     *     prices: list<array{price_unit: 'term'|'quarter'|'month'|'week'|'class', price: float, couple_price: float|null}>,
     *     price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *     bundles: list<array{
     *       price_unit: 'term'|'quarter'|'month'|'week'|'class',
     *       price: float,
     *       name: string,
     *       classes: int
     *     }>
     *   },
     *   classes: list<ClassSummary&array{
     *     capacity: int|null,
     *     counts: array{leader: int, follower: int, both: int, total: int},
     *     couples: int,
     *     waiting: int,
     *     expected: int
     *   }>
     * }
     */
    public function overview(Term $term, WaitlistOverview $waitlist, ClassLimits $limits, Places $places): JsonResponse
    {
        $counts = Enrolment::query()
            ->where('term_id', $term->id)
            ->notEndedBy($this->scheduler->referenceDay($term))
            ->orderBy('starts_on')->orderBy('id')
            ->get(['id', 'user_id', 'dance_class_id', 'role'])->toBase()
            // Whoever changes role today has two until midnight: the new one counts.
            ->keyBy(fn (Enrolment $e) => $e->dance_class_id.'-'.$e->user_id)
            ->groupBy('dance_class_id');

        $couples = $this->couples->countByClass($term);
        $waiting = $waitlist->counts($term);

        $classes = DanceClass::query()
            ->with(['discipline', 'level', 'room'])
            ->where(fn ($q) => $q->where('active', true)->orWhereIn('id', $counts->keys()))
            ->orderBy('weekday')
            ->orderBy('starts_at')
            ->get();
        $max = $limits->of($term, $classes->toBase());
        $expected = $places->expected($term, $classes->toBase());
        $classes = $classes->map(function (DanceClass $class) use ($counts, $couples, $waiting, $max, $expected) {
            $rows = $counts->get($class->id, collect());
            $by = fn (?DanceRole $role) => $rows->filter(fn (Enrolment $e) => $e->role === $role)->count();

            return ClassSummary::of($class)->resolve() + ['capacity' => $max[$class->id], 'counts' => [
                'leader' => $by(DanceRole::Leader),
                'follower' => $by(DanceRole::Follower),
                'both' => $by(DanceRole::Both),
                'total' => $rows->count(),
            ], 'couples' => $couples[$class->id] ?? 0, 'waiting' => $waiting[$class->id] ?? 0, 'expected' => $expected[$class->id] ?? 0];
        });

        return response()->json(['term' => $term, 'classes' => $classes]);
    }

    /**
     * The students of one class in one term, with the dates they are in it
     * and their partner, if they have one.
     * Enrolments that have already ended come last.
     */
    public function roster(Request $request, DanceClass $class): AnonymousResourceCollection
    {
        $termId = (int) $request->validate(['term_id' => ['required', 'integer', 'exists:terms,id']])['term_id'];
        $today = $this->scheduler->referenceDay(Term::query()->findOrFail($termId))->toDateString();

        $enrolments = Enrolment::query()
            ->with(['user', 'term'])
            ->where('dance_class_id', $class->id)
            ->where('term_id', $termId)
            ->join('users', 'users.id', '=', 'enrolments.user_id')
            // Current first, then ended; leaders, then followers, then both roles. Works on MySQL and SQLite.
            ->orderByRaw('case when enrolments.ends_on is not null and enrolments.ends_on < ? then 1 else 0 end', [$today])
            ->orderByRaw("case enrolments.role when 'leader' then 0 when 'follower' then 1 else 2 end")
            ->orderBy('users.name')
            ->orderBy('enrolments.starts_on')
            ->select('enrolments.*')
            ->get();

        return EnrolmentResource::collection($this->couples->attach($enrolments));
    }

    /**
     * Enrol a student. Without a start date, someone added after the term
     * has started joins from the class's next date, so the classes already
     * held stay as they were. With a partner, both are enrolled (whoever is
     * not in the class yet) and linked as a couple, or neither is.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'dance_class_id' => ['required', 'integer', 'exists:dance_classes,id'],
            'term_id' => ['required', 'integer', 'exists:terms,id'],
            'role' => ['nullable', Rule::enum(DanceRole::class)],
            'starts_on' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'ends_on' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'price_unit' => ['sometimes', 'nullable', Rule::enum(PriceUnit::class)],
            'partner' => ['sometimes', 'nullable', 'array'],
            'partner.user_id' => ['required_with:partner', 'integer', 'exists:users,id', 'different:user_id'],
            // Empty: the role that goes with the student's.
            'partner.role' => ['sometimes', 'nullable', Rule::enum(DanceRole::class)],
            'partner.price_unit' => ['sometimes', 'nullable', Rule::enum(PriceUnit::class)],
        ]);

        $student = User::query()->findOrFail((int) $data['user_id']);
        $class = DanceClass::query()->with('discipline')->findOrFail((int) $data['dance_class_id']);
        $term = Term::query()->findOrFail((int) $data['term_id']);
        $own = Arr::only($data, ['role', 'starts_on', 'ends_on', 'price_unit']);

        if ($with = $data['partner'] ?? null) {
            $dates = Arr::only($data, ['starts_on', 'ends_on']);
            $role = $with['role'] ?? (isset($data['role']) ? DanceRole::from($data['role'])->partner()->value : null);
            $enrolment = $this->enrolments->enrolCouple(
                $student, User::query()->findOrFail((int) $with['user_id']), $class, $term, $own,
                ['role' => $role, 'price_unit' => $with['price_unit'] ?? null] + $dates,
            );
        } else {
            $enrolment = $this->enrolments->enrol($student, $class, $term, $own);
        }

        $this->couples->attach(collect([$enrolment]));

        return (new EnrolmentResource($enrolment->load(['user', 'term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room'])))
            ->response()->setStatusCode(201);
    }

    /**
     * Change the role, from the next date on (classes already held keep the
     * old one), or correct the dates.
     */
    public function update(Request $request, Enrolment $enrolment, RoleChanges $roles, HeldSpots $held, Waitlist $waitlist): JsonResponse
    {
        $data = $request->validate([
            'role' => ['sometimes', 'nullable', Rule::enum(DanceRole::class)],
            'starts_on' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'ends_on' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'price_unit' => ['sometimes', 'nullable', Rule::enum(PriceUnit::class)],
        ]);

        // All of it or nothing: a refused date must not leave a new price behind.
        $enrolment = DB::transaction(function () use ($data, $enrolment, $roles, $held, $waitlist) {
            User::lock($enrolment->user_id);
            // As it is now: another change may have been saved while this one waited.
            $enrolment->unsetRelation('couple')->refresh()->load(['term', 'user', 'danceClass.discipline']);
            if (array_key_exists('price_unit', $data)) {
                $this->rules->assertOffered($enrolment->term, $data['price_unit']);
                $enrolment->update(['price_unit' => $data['price_unit']]);
            }

            if (array_key_exists('starts_on', $data) || array_key_exists('ends_on', $data)) {
                $span = $this->rules->normalisedSpan([
                    'starts_on' => array_key_exists('starts_on', $data) ? $data['starts_on'] : $enrolment->starts_on?->toDateString(),
                    'ends_on' => array_key_exists('ends_on', $data) ? $data['ends_on'] : $enrolment->ends_on?->toDateString(),
                ], $enrolment->term);
                $this->rules->assertSpan($enrolment->user, $enrolment->danceClass, $enrolment->term, $span['starts_on'], $span['ends_on'], $enrolment);
                $before = $enrolment->replicate()->setRelation('term', $enrolment->term);
                $enrolment->fill($span);
                // Whoever has left the school can have their dates corrected, never be put back in a class.
                if ($enrolment->lastDay()->greaterThan($before->lastDay())) {
                    $this->rules->assertEnrollable($enrolment->user);
                }
                $enrolment->save();
                if ($enrolment->lastDay()->greaterThan($before->lastDay()) && ! $enrolment->lastDay()->lessThan($enrolment->term->ends_on)) {
                    $waitlist->leaveOnceIn($enrolment);
                }
                $this->coupleDates->trim($enrolment->user_id, $enrolment->dance_class_id, $enrolment->term_id, $before);
                $held->releaseEnrolled($enrolment);
            }

            if (array_key_exists('role', $data)) {
                $enrolment = $roles->change($enrolment, $this->rules->roleFor($enrolment->danceClass, $data['role']));
            }

            return $enrolment;
        }, attempts: 3);

        // 200 even when a role change started a new enrolment.
        $this->couples->attach(collect([$enrolment]));

        return (new EnrolmentResource($enrolment->load('user')))->response()->setStatusCode(200);
    }

    /**
     * Move the student to another class from its next date on, and also in the
     * later terms where they are in this one, if asked. Classes already held
     * stay. With "notify", they are told.
     */
    public function move(Request $request, Enrolment $enrolment, Notices $notices): JsonResponse
    {
        $data = $request->validate([
            'dance_class_id' => ['required', 'integer', 'exists:dance_classes,id', Rule::notIn([$enrolment->dance_class_id])],
            'role' => ['nullable', Rule::enum(DanceRole::class)],
            'later_terms' => ['sometimes', 'boolean'],
            'notify' => ['sometimes', 'boolean'],
        ]);
        $old = $enrolment->danceClass;
        $class = DanceClass::query()->with('discipline')->findOrFail((int) $data['dance_class_id']);
        [$new, $later] = $this->enrolments->move($enrolment, $class, $data['role'] ?? null, (bool) ($data['later_terms'] ?? false));
        $this->couples->attach(collect([$new]));

        $new->load(['user', 'term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room']);
        $told = $request->boolean('notify') ? $notices->tell($new->user, new MovedToClass($new, $old), NoticeGroup::Classes, 'class_move') : null;

        return (new EnrolmentResource($new))->additional([
            'later_terms' => $later,
            /** @var array{sent: int, mail_configured: bool}|null */
            'emails' => $request->boolean('notify') ? ['sent' => (int) Notices::leaves($told), 'mail_configured' => SchoolMail::configured()] : null,
        ])->response()->setStatusCode(201);
    }

    /**
     * Take the student out of the class from its next date. Classes already
     * held keep them; an enrolment with none held yet is deleted. One that is
     * already over is only deleted, with its past classes, once confirmed.
     * Their partner stays in the class, unless asked to leave too.
     */
    public function destroy(Request $request, Enrolment $enrolment): JsonResponse
    {
        $data = $request->validate(['with_partner' => ['sometimes', 'boolean'], 'confirm' => ['sometimes', 'boolean']]);
        $partner = ($data['with_partner'] ?? false) ? $this->couples->partnerEnrolment($enrolment) : null;

        return DB::transaction(function () use ($data, $enrolment, $partner) {
            User::lock($enrolment->user_id, $partner->user_id ?? $enrolment->user_id);
            // As they are now: a second click must not undo what the first one kept.
            $enrolment = Enrolment::query()->findOrFail($enrolment->id);
            $partner = $partner ? Enrolment::query()->find($partner->id) : null;
            if (! ($data['confirm'] ?? false) && $this->enrolments->isOver($enrolment)) {
                return response()->json(['message' => __('students.delete_past'), 'confirm_required' => true], 409);
            }
            $kept = $this->enrolments->remove($enrolment, tell: $partner === null);
            if ($partner) {
                $this->enrolments->remove($partner, tell: false);
            }

            return $kept
                ? response()->json(['data' => new EnrolmentResource($kept->load(['user', 'term'])), 'ended' => true])
                : response()->json(null, 204);
        }, attempts: 3);
    }
}
