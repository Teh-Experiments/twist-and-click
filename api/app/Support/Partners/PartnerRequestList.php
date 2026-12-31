<?php

namespace App\Support\Partners;

use App\Enums\Role;
use App\Http\Resources\ClassSummary;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\User;
use Illuminate\Support\Collection;

/**
 * Partner requests as managers see them, with who each one is about and
 * their roles, read with the same few queries however many there are.
 */
class PartnerRequestList
{
    public function __construct(private readonly PartnerRequests $requests, private readonly Couples $couples) {}

    /** @return list<array<string, mixed>> the ones a manager can approve first */
    public function rows(): array
    {
        $open = $this->requests->open();
        $byEmail = User::query()->where('role', Role::Student)->where('active', true)
            ->whereRaw('lower(email) in ('.implode(',', array_fill(0, max(1, $open->count()), '?')).')', $open->pluck('partner_email')->all() ?: [''])
            ->get()->keyBy(fn (User $u) => mb_strtolower($u->email));
        // Whoever answered already is known by their account, whatever their address is now.
        $partners = $open->mapWithKeys(fn (PartnerRequest $r) => [$r->id => $r->partner_id !== null ? $r->partner : $byEmail->get($r->partner_email)]);
        $enrolments = $this->enrolments($open, $partners->filter()->pluck('id')->concat($open->pluck('user_id'))->unique());

        return $open->map(function (PartnerRequest $r) use ($partners, $enrolments) {
            $partner = $partners[$r->id];
            $mine = $enrolments->get("{$r->user_id}-{$r->dance_class_id}-{$r->term_id}");
            $theirs = $partner ? $enrolments->get("{$partner->id}-{$r->dance_class_id}-{$r->term_id}") : null;

            return [
                'id' => $r->id,
                'status' => $r->status->value,
                'student' => $this->person($r->user),
                'role' => $mine?->role?->value,
                // Null while no active student has the address.
                'partner' => $partner ? $this->person($partner) : null,
                'partner_email' => $r->partner_email,
                // Their role in the class, or the one they would be enrolled in: the one that goes with whoever asked.
                'partner_role' => ($theirs ? $theirs->role : $mine?->role?->partner())?->value,
                'partner_in_class' => $theirs !== null,
                'term' => ['id' => $r->term->id, 'name' => $r->term->name],
                'class' => ClassSummary::in($r->danceClass, $r->term),
            ];
        })->values()->all();
    }

    /** @return array{id: int, name: string} */
    private function person(User $user): array
    {
        return ['id' => $user->id, 'name' => $user->name];
    }

    /**
     * Each person's enrolment that still counts, the soonest one, by
     * "student-class-term" (as Couples::enrolmentOf(), for all at once).
     *
     * @param  Collection<int, PartnerRequest>  $open
     * @param  Collection<int, int>  $people
     * @return Collection<string, Enrolment>
     */
    private function enrolments(Collection $open, Collection $people): Collection
    {
        $next = $open->unique(fn (PartnerRequest $r) => "{$r->dance_class_id}-{$r->term_id}")
            ->mapWithKeys(fn (PartnerRequest $r) => ["{$r->dance_class_id}-{$r->term_id}" => $this->couples->nextDay($r->dance_class_id, $r->term)]);

        return Enrolment::query()->with('term')
            ->whereIn('user_id', $people)
            ->whereIn('dance_class_id', $open->pluck('dance_class_id')->unique())
            ->whereIn('term_id', $open->pluck('term_id')->unique())
            ->get()->toBase()
            ->filter(fn (Enrolment $e) => ($day = $next->get("{$e->dance_class_id}-{$e->term_id}")) && ! $e->lastDay()->lessThan($day))
            // The last one wins in keyBy, so the soonest goes last.
            ->sortByDesc(fn (Enrolment $e) => $e->firstDay()->toDateString())
            ->keyBy(fn (Enrolment $e) => "{$e->user_id}-{$e->dance_class_id}-{$e->term_id}");
    }
}
