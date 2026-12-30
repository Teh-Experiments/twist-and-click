<?php

namespace App\Support\Attendance;

use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * The students covering open spots in a class date, with the level they dance
 * at in its style (their highest class this term), so a manager can see who is
 * coming and from where.
 */
class Coverers
{
    /**
     * @return list<array{id: int, user_id: int, name: string, role: string, claimed_at: string, by_school: bool, level: ?string, higher_level: bool}>
     */
    public function of(DateRoster $roster): array
    {
        return $this->ofAll([$roster])[$roster->session->id];
    }

    /**
     * of() for many sessions, with the same few queries however many there are.
     *
     * @param  array<int, DateRoster>  $rosters
     * @return array<int, list<array{id: int, user_id: int, name: string, role: string, claimed_at: string, by_school: bool, level: ?string, higher_level: bool}>> by session id
     */
    public function ofAll(array $rosters): array
    {
        $sessions = new EloquentCollection(array_map(fn (DateRoster $r) => $r->session, $rosters));
        $claims = new EloquentCollection(collect($rosters)->flatMap(fn (DateRoster $r) => $r->claims->all())->all());
        if ($claims->isEmpty()) {
            return $sessions->toBase()->mapWithKeys(fn (ClassSession $s) => [$s->id => []])->all();
        }
        $claims->loadMissing('user:id,name');
        $sessions->loadMissing('danceClass.level');
        $enrolments = Enrolment::query()
            ->with('danceClass.level')
            ->whereIn('term_id', $sessions->pluck('term_id')->unique())
            ->whereIn('user_id', $claims->pluck('user_id')->unique())
            ->get();

        return collect($rosters)->mapWithKeys(fn (DateRoster $r) => [
            $r->session->id => $this->describe($r, $enrolments),
        ])->all();
    }

    /**
     * @param  EloquentCollection<int, Enrolment>  $enrolments  of the claiming students, any class
     * @return list<array{id: int, user_id: int, name: string, role: string, claimed_at: string, by_school: bool, level: ?string, higher_level: bool}>
     */
    private function describe(DateRoster $roster, EloquentCollection $enrolments): array
    {
        $session = $roster->session;
        $class = $session->danceClass;
        $levels = $enrolments
            ->filter(fn (Enrolment $e) => $e->term_id === $session->term_id && $e->covers($session->date)
                && $e->danceClass->discipline_id === $class->discipline_id)
            ->groupBy('user_id')
            ->map(fn (Collection $mine) => $mine->map(fn (Enrolment $e) => $e->danceClass->level)->sortByDesc('position')->first());

        return $roster->claims->toBase()->map(function (SpotClaim $c) use ($levels, $class) {
            $level = $levels->get($c->user_id);

            return [
                'id' => $c->id,
                'user_id' => $c->user_id,
                'name' => $c->user->name,
                'role' => $c->role->value,
                'claimed_at' => $c->claimed_at->toIso8601ZuluString(),
                // A manager put them there; false when they took the spot themselves.
                'by_school' => $c->added_by !== null,
                'level' => $level?->name,
                'higher_level' => $level !== null && $level->position > $class->level->position,
            ];
        })->values()->all();
    }
}
