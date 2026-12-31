<?php

namespace App\Support\Partners;

use App\Enums\PartnerRequestStatus as Status;
use App\Enums\SessionStatus;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\Enrolments;
use App\Support\Schedule\SchoolClock;
use App\Support\System\SwitchedOff;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * A student asks to be linked with a partner in one of their classes: the
 * partner accepts, then a manager approves, which also enrols a partner who
 * is not in the class yet.
 *
 * The student names the partner by email, and is never told whether that
 * address belongs to a student: the request just waits for an answer. It
 * goes by that address until the partner answers or changes their own email
 * (see User), and by the student (partner_id) from then on.
 *
 * A school that links partners itself switches new requests off; the ones
 * already sent can still be answered, approved or turned down.
 */
class PartnerRequests
{
    /** Days that whoever asked still sees a request nobody answered before its term ended. */
    private const EXPIRED_DAYS = 14;

    /** What a request is shown with. */
    private const WITH = ['user', 'partner', 'term', 'danceClass.discipline', 'danceClass.level', 'danceClass.room', 'danceClass.scheduleChange.room'];

    public function __construct(
        private readonly Couples $couples,
        private readonly Enrolments $enrolments,
        private readonly PartnerNotices $notices,
        private readonly SchoolClock $clock,
    ) {}

    public function ask(User $student, DanceClass $class, Term $term, string $email): PartnerRequest
    {
        SwitchedOff::unless(Setting::current()->partner_requests_enabled, __('couples.school_links'));
        $email = mb_strtolower(trim($email));
        abort_unless($class->discipline->partnered, 422, __('couples.not_partnered'));
        abort_if($email === mb_strtolower($student->email), 422, __('couples.same_student'));

        $request = DB::transaction(function () use ($student, $class, $term, $email) {
            // One at a time per student, so two taps do not leave two requests.
            User::lock($student->id);
            $mine = $this->couples->enrolmentOf($student->id, $class, $term);
            abort_if($mine === null, 422, __('couples.own_class_only'));
            abort_unless($this->hasDatesLeft($mine), 422, __('couples.no_dates_left'));
            abort_if($this->hasPartner($mine), 422, __('couples.you_have_partner'));

            $before = PartnerRequest::query()->where('user_id', $student->id)
                ->where('dance_class_id', $class->id)->where('term_id', $term->id)->get();
            abort_if($before->contains(fn (PartnerRequest $r) => in_array($r->status, Status::open(), true)), 422, __('couples.already_asked'));
            // Someone who said no is not asked again.
            abort_if($before->contains(fn (PartnerRequest $r) => $r->status === Status::Declined && $r->partner_email === $email), 422, __('couples.said_no'));

            return PartnerRequest::query()->create([
                'user_id' => $student->id, 'dance_class_id' => $class->id, 'term_id' => $term->id, 'partner_email' => $email,
            ]);
        }, attempts: 3);

        if ($partner = $request->askedOf()) {
            $this->notices->asked($request, $partner);
        }

        return $request->load(self::WITH);
    }

    /** @return Collection<int, PartnerRequest> the student's own, answered ones included, until their term ends; still open ones, a while longer */
    public function sentBy(User $student): Collection
    {
        $today = $this->clock->today();
        $expired = PartnerRequest::query()->with(self::WITH)->open()
            ->whereHas('term', fn ($q) => $q->where('ends_on', '<', $today->toDateString())
                ->where('ends_on', '>=', $today->subDays(self::EXPIRED_DAYS)->toDateString()))
            ->where('user_id', $student->id)->orderBy('id')->get()
            ->each(function (PartnerRequest $r) {
                $r->expired = true;
            });

        return $this->current()->where('user_id', $student->id)->where('dismissed', false)->get()->concat($expired);
    }

    /** @return Collection<int, PartnerRequest> waiting for this student's answer */
    public function waitingFor(User $student): Collection
    {
        return $this->current()->where('status', Status::Pending)
            ->where(fn ($q) => $q->where('partner_id', $student->id)
                ->orWhere(fn ($w) => $w->whereNull('partner_id')->where('partner_email', mb_strtolower($student->email))))
            ->where('user_id', '!=', $student->id)
            ->get();
    }

    /** @return Collection<int, PartnerRequest> this student said yes to, waiting for a manager */
    public function acceptedBy(User $student): Collection
    {
        return $this->current()->where('status', Status::Accepted)->where('partner_id', $student->id)->get();
    }

    /**
     * Whoever asked takes it back (the partner is told), or clears an answer
     * they have read. It is held and read again first: the partner may have
     * just said yes, and a second tap finds it gone and tells nobody again.
     */
    public function clear(PartnerRequest $request, User $student): void
    {
        abort_unless($request->user_id === $student->id, 404);
        $request = DB::transaction(function () use ($request) {
            $now = PartnerRequest::query()->whereKey($request->id)->lockForUpdate()->firstOrFail();
            $now->status === Status::Declined ? $now->update(['dismissed' => true]) : $now->delete();

            return $now;
        }, attempts: 3);
        $over = $request->term->ends_on->lessThan($this->clock->today());
        if (in_array($request->status, Status::open(), true) && ! $over && $partner = $request->askedOf()) {
            $this->notices->withdrawn($request, $partner);
        }
    }

    /** @return Collection<int, PartnerRequest> for managers: the ones they can approve first */
    public function open(): Collection
    {
        return $this->current()->open()->get()
            ->sortBy(fn (PartnerRequest $r) => $r->status === Status::Accepted ? 0 : 1)->values();
    }

    /** How many wait for a manager. */
    public function toApprove(): int
    {
        return $this->current()->where('status', Status::Accepted)->count();
    }

    /** The partner's yes or no. A yes can become a no until the school confirms it. Whoever asked is told of a no. */
    public function answer(PartnerRequest $request, User $partner, bool $accept): PartnerRequest
    {
        // As if it did not exist, for anyone but the person asked.
        $theirs = $request->partner_id !== null ? $request->partner_id === $partner->id : $request->partner_email === mb_strtolower($partner->email);
        abort_unless($theirs, 404);

        $agreed = false;
        $request = DB::transaction(function () use ($request, $partner, $accept, &$agreed) {
            // The students before the request, like approve(): the other way round, the two would block each other.
            User::lock($request->user_id, $partner->id);
            $now = $this->statusNow($request);
            abort_unless(in_array($now, $accept ? [Status::Pending] : Status::open(), true), 404);
            $agreed = $now === Status::Accepted;
            if ($accept) {
                $this->assertCanAccept($request, $partner);
            }
            $request->update(['status' => $accept ? Status::Accepted : Status::Declined, 'partner_id' => $partner->id]);

            return $request;
        }, attempts: 3);
        if (! $accept) {
            $this->notices->declined($request, $partner, $agreed);
        }

        return $request;
    }

    /** Refuses a yes that no manager could confirm. */
    private function assertCanAccept(PartnerRequest $request, User $partner): void
    {
        $asker = $this->couples->enrolmentOf($request->user_id, $request->danceClass, $request->term);
        abort_unless($asker !== null && $this->hasDatesLeft($asker), 422, __('couples.no_dates_left'));
        $mine = $this->couples->enrolmentOf($partner->id, $request->danceClass, $request->term);
        abort_if($mine !== null && $this->hasPartner($mine), 422, __('couples.you_have_partner'));
        abort_if($mine?->role && $asker->role && ! $mine->role->fits($asker->role), 422, __('couples.your_same_role', ['name' => $request->user->name]));
        abort_if($this->agreedElsewhere($request, $partner), 422, __('couples.already_agreed'));
    }

    /** Another request for the same class that this student said yes to, or somebody said yes to theirs: a manager can only approve one. */
    private function agreedElsewhere(PartnerRequest $request, User $partner): bool
    {
        return PartnerRequest::query()->whereKeyNot($request->id)->where('status', Status::Accepted)
            ->where('dance_class_id', $request->dance_class_id)->where('term_id', $request->term_id)
            ->where(fn (Builder $q) => $q->where('partner_id', $partner->id)->orWhere('user_id', $partner->id))
            ->exists();
    }

    /**
     * The request's status as saved, held until the transaction ends: someone
     * else may have answered since this page was opened. Null when it is gone.
     */
    private function statusNow(PartnerRequest $request): ?Status
    {
        return PartnerRequest::query()->whereKey($request->id)->lockForUpdate()->first()?->status;
    }

    /** Its status, when it can still be approved or turned down. */
    private function refuseAnswered(PartnerRequest $request): Status
    {
        $now = $this->statusNow($request);
        abort_unless($now !== null && in_array($now, Status::open(), true), 422, __('couples.already_answered'));

        return $now;
    }

    /**
     * Links the two, enrolling the partner first if needed. A manager can
     * also approve before the partner answers, when they know from elsewhere.
     */
    public function approve(PartnerRequest $request, ?string $role, ?string $priceUnit): ClassCouple
    {
        $partner = $request->askedOf();
        abort_if($partner === null, 422, __('couples.no_student', ['email' => $request->partner_email]));

        $couple = DB::transaction(function () use ($request, $partner, $role, $priceUnit) {
            User::lock($request->user_id, $partner->id);
            $this->refuseAnswered($request);
            [$class, $term] = [$request->danceClass, $request->term];
            $mine = $this->couples->enrolmentOf($request->user_id, $class, $term);
            abort_if($mine === null, 422, __('couples.not_in_class', ['name' => $request->user->name]));
            $this->enrolments->enrolCouple($request->user, $partner, $class, $term, [], [
                'role' => $role ?? $mine->role?->partner()->value, 'price_unit' => $priceUnit,
            ]);
            $this->couples->goOn($class, $term, $request->user_id);

            return ClassCouple::query()->withStudent($partner->id)->withStudent($request->user_id)
                ->where('dance_class_id', $class->id)->where('term_id', $term->id)->latest('id')->firstOrFail();
        }, attempts: 3);
        $later = ClassCouple::query()->with('term')->withStudent($partner->id)->withStudent($request->user_id)
            ->where('dance_class_id', $couple->dance_class_id)->get()
            ->filter(fn (ClassCouple $c) => $c->term->starts_on->greaterThan($request->term->ends_on))
            ->sortBy(fn (ClassCouple $c) => $c->term->starts_on->toDateString())->values();
        $this->notices->linked($couple, $later);

        return $couple;
    }

    public function reject(PartnerRequest $request): void
    {
        $before = DB::transaction(function () use ($request) {
            $before = $this->refuseAnswered($request);
            $request->update(['status' => Status::Rejected]);

            return $before;
        }, attempts: 3);
        $this->notices->rejected($request, $request->refresh()->askedOf(), agreed: $before === Status::Accepted);
    }

    /** Is there a class left to dance together before the term, or their time in it, is over? */
    private function hasDatesLeft(Enrolment $enrolment): bool
    {
        return ClassSession::query()->where('dance_class_id', $enrolment->dance_class_id)->where('term_id', $enrolment->term_id)
            ->where('status', SessionStatus::Scheduled)->where('starts_at', '>', CarbonImmutable::now())
            ->where('date', '<=', $enrolment->lastDay()->toDateString())->exists();
    }

    private function hasPartner(Enrolment $enrolment): bool
    {
        return $this->couples->attach(collect([$enrolment]))->first()->couple !== null;
    }

    /**
     * Requests in terms that have not ended, of active students, the oldest first.
     *
     * @return Builder<PartnerRequest>
     */
    private function current(): Builder
    {
        return PartnerRequest::query()->with(self::WITH)
            ->whereHas('term', fn ($q) => $q->where('ends_on', '>=', $this->clock->today()->toDateString()))
            ->whereHas('user', fn ($q) => $q->where('active', true))
            ->orderBy('id');
    }
}
