<?php

namespace App\Support\Attendance;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SessionVisitor;
use App\Models\SpotClaim;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * Who is expected at each session: the students enrolled in its class for
 * its term on its date, with their absence notices, plus students from other
 * classes who took an open spot and visitors without an account. Students on a
 * pause that day are not expected: they are listed apart, under "paused".
 */
class SessionRoster
{
    public function __construct(private readonly Pauses $pauses) {}

    /**
     * @param  Collection<int, ClassSession>  $sessions
     * @return array<int, DateRoster> by session id
     */
    public function load(Collection $sessions, bool $withStudents = false): array
    {
        if ($sessions->isEmpty()) {
            return [];
        }

        $enrolments = Enrolment::query()
            ->when($withStudents, fn ($q) => $q->with('user:id,name,email,active'))
            ->whereIn('dance_class_id', $sessions->pluck('dance_class_id')->unique())
            ->whereIn('term_id', $sessions->pluck('term_id')->unique())
            ->get();
        $pauses = $this->pauses->of($enrolments->pluck('user_id'));
        $enrolments = $enrolments->groupBy(fn (Enrolment $e) => $e->dance_class_id.'-'.$e->term_id);

        $absences = Absence::query()
            ->whereIn('class_session_id', $sessions->pluck('id'))
            ->get()
            ->groupBy('class_session_id');

        $claims = SpotClaim::query()
            ->active()
            ->when($withStudents, fn ($q) => $q->with('user:id,name,email'))
            ->whereIn('class_session_id', $sessions->pluck('id'))
            ->orderBy('claimed_at')
            ->get()
            ->groupBy('class_session_id');

        $visitors = SessionVisitor::query()->whereIn('class_session_id', $sessions->pluck('id'))->orderBy('name')->get()->groupBy('class_session_id');

        $result = [];
        foreach ($sessions as $session) {
            $day = $session->date->toDateString();
            $students = $enrolments->get($session->dance_class_id.'-'.$session->term_id, collect())
                ->filter(fn (Enrolment $e) => $e->covers($session->date));
            [$paused, $expected] = $students->partition(fn (Enrolment $e) => Pauses::covers($pauses, $e->user_id, $day));
            $result[$session->id] = new DateRoster(
                $session,
                enrolments: $expected->values(),
                absences: $absences->get($session->id, collect())->keyBy('user_id'),
                // Someone who took a spot and joined the class later is in it once, as one of its students.
                claims: $claims->get($session->id, new EloquentCollection)->whereNotIn('user_id', $students->pluck('user_id'))->values(),
                paused: $paused->values(),
                visitors: $visitors->get($session->id, new EloquentCollection),
            );
        }

        return $result;
    }

    /** One date's, with the names of its people. */
    public function of(ClassSession $session): DateRoster
    {
        return $this->load(collect([$session]), withStudents: true)[$session->id];
    }

    /**
     * Adds a date that went ahead to each expected student's own attendance:
     * dates expected at, absences, and of those how many were notified in
     * time or late.
     *
     * @param  array<int, array{sessions: int, absences: int, in_time: int, late: int}>  $byStudent  by user id
     */
    public function tallyStudents(array &$byStudent, DateRoster $roster): void
    {
        foreach ($roster->enrolments as $e) {
            $byStudent[$e->user_id] ??= ['sessions' => 0, 'absences' => 0, 'in_time' => 0, 'late' => 0];
            $byStudent[$e->user_id]['sessions']++;
            if ($absence = $roster->absences->get($e->user_id)) {
                $byStudent[$e->user_id]['absences']++;
                $byStudent[$e->user_id][$absence->late ? 'late' : 'in_time']++;
            }
        }
    }

    /**
     * The students covering open spots in a session, with the level they dance
     * at in the class's discipline (their highest class this term), so a
     * manager can see who is coming and from where.
     *
     * @return list<array{id: int, user_id: int, name: string, role: string, claimed_at: string, by_school: bool, level: ?string, higher_level: bool}>
     */
    public function covering(DateRoster $roster): array
    {
        return $this->coveringAll([$roster])[$roster->session->id];
    }

    /**
     * covering() for many sessions, with the same few queries however many there are.
     *
     * @param  array<int, DateRoster>  $rosters
     * @return array<int, list<array{id: int, user_id: int, name: string, role: string, claimed_at: string, by_school: bool, level: ?string, higher_level: bool}>> by session id
     */
    public function coveringAll(array $rosters): array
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
