<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Enums\PartnerRequestStatus;
use App\Models\ClassCouple;
use App\Models\Enrolment;
use App\Models\PartnerRequest;
use App\Models\Term;
use App\Models\User;
use Illuminate\Support\Collection;

/** Who came with a partner in the example school, and who is asking for one. */
class DemoSchoolCouples
{
    /**
     * About one in three pairs of a partnered class, in every term both are
     * in it. The student who can log in has a partner in one of their
     * classes, and someone asking to be theirs in another.
     */
    public function create(Term $current, ?User $star): void
    {
        $classes = Enrolment::query()->where('term_id', $current->id)->toTermEnd()->whereNotNull('role')
            ->with('user')->orderBy('id')->get()->groupBy('dance_class_id')->sortKeys();
        $starHas = false;
        $asked = false;

        foreach ($classes as $classId => $all) {
            $mine = $star ? $all->firstWhere('user_id', $star->id) : null;
            $others = $all->reject(fn (Enrolment $e) => $star !== null && $e->user_id === $star->id);
            $leaders = $others->where('role', DanceRole::Leader)->values();
            $followers = $others->where('role', DanceRole::Follower)->values();
            if ($mine && ($partner = ($mine->role === DanceRole::Leader ? $followers : $leaders)->shift())) {
                $starHas ? $this->ask($partner, $mine->user) : $this->couple($classId, $partner, $mine);
                $starHas = true;
            }
            foreach (range(0, intdiv(min($leaders->count(), $followers->count()), 3)) as $i) {
                if (isset($leaders[$i], $followers[$i])) {
                    $this->couple($classId, $leaders[$i], $followers[$i]);
                }
            }
            // Two who agree, and only need a manager's yes.
            $last = $leaders->count() > 2 && $followers->count() > 2 ? [$leaders->last(), $followers->last()] : null;
            if (! $asked && $last) {
                $this->ask($last[0], $last[1]->user, PartnerRequestStatus::Accepted);
                $asked = true;
            }
        }
    }

    /** Together in each term both are in the class, the whole term. */
    private function couple(int $classId, Enrolment $one, Enrolment $other): void
    {
        $ids = collect([$one->user_id, $other->user_id])->sort()->values();
        Enrolment::query()->where('dance_class_id', $classId)->whereIn('user_id', $ids)->toTermEnd()->get()
            ->groupBy('term_id')
            ->filter(fn (Collection $both) => $both->pluck('user_id')->unique()->count() === 2 && $both->every(fn (Enrolment $e) => $e->starts_on === null))
            ->each(fn (Collection $both, int $termId) => ClassCouple::query()->create([
                'dance_class_id' => $classId, 'term_id' => $termId, 'first_user_id' => $ids[0], 'second_user_id' => $ids[1],
            ]));
    }

    private function ask(Enrolment $from, User $to, PartnerRequestStatus $status = PartnerRequestStatus::Pending): void
    {
        PartnerRequest::query()->create([
            'user_id' => $from->user_id, 'dance_class_id' => $from->dance_class_id, 'term_id' => $from->term_id,
            'partner_email' => mb_strtolower($to->email), 'status' => $status,
            'partner_id' => $status === PartnerRequestStatus::Accepted ? $to->id : null,
        ]);
    }
}
