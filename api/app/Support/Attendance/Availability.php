<?php

namespace App\Support\Attendance;

use App\Models\ClassSession;

/**
 * Which students can't be at a class on its date, whoever asks: an open spot
 * a student takes, the emails about it, and a manager filling it by hand.
 */
class Availability
{
    public function __construct(private readonly Rosters $rosters, private readonly Pauses $pauses) {}

    /**
     * Who can't be there, and why: "busy" in another class at that time they
     * have not given notice for, or "paused". However many students, the same
     * few queries.
     *
     * @param  array<int>  $ids
     * @return array<int, 'busy'|'paused'> by student id
     */
    public function unavailable(ClassSession $session, array $ids): array
    {
        if ($ids === []) {
            return [];
        }
        $others = ClassSession::query()->atTheHourOf($session)->get();
        $busy = collect($this->rosters->load($others))
            ->flatMap(fn (DateRoster $r) => $r->coming())
            ->flip();
        $pauses = $this->pauses->of($ids);
        $day = $session->date->toDateString();

        $why = [];
        foreach ($ids as $id) {
            if (Pauses::covers($pauses, $id, $day)) {
                $why[$id] = 'paused';
            } elseif ($busy->has($id)) {
                $why[$id] = 'busy';
            }
        }

        return $why;
    }
}
