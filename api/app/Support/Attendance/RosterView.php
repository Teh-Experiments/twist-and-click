<?php

namespace App\Support\Attendance;

use App\Http\Resources\SessionResource;
use App\Models\ClassCouple;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SessionVisitor;
use App\Support\Enrolment\ClassLimits;
use App\Support\Partners\Couples;
use App\Support\Recaps\RecapPresenter;
use App\Support\Schedule\TeacherAccess;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

/** The calendar and one-date answers shared by the manager's and the teachers' calendars. */
class RosterView
{
    private const ROLE_ORDER = ['leader' => 0, 'follower' => 1, 'both' => 2];

    public function __construct(
        private readonly SessionRoster $roster,
        private readonly Absences $absences,
        private readonly Couples $couples,
        private readonly RecapPresenter $recaps,
        private readonly ClassLimits $limits,
    ) {}

    /**
     * Each session with how many are enrolled, coming and missing per role.
     *
     * @param  Collection<int, ClassSession>  $sessions  with danceClass.discipline loaded
     * @param  (Closure(ClassSession): array<string, mixed>)|null  $extra  more fields per session
     * @return list<array<string, mixed>>
     */
    public function calendar(Request $request, Collection $sessions, ?Closure $extra = null): array
    {
        $rosters = $this->roster->load($sessions);
        $recaps = $this->recaps->among($sessions);

        return $sessions->map(function (ClassSession $s) use ($request, $rosters, $recaps, $extra) {
            $counts = $rosters[$s->id]->counts();

            return (new SessionResource($s))->resolve($request) + [
                'counts' => [
                    'enrolled' => $counts->enrolled->total,
                    'coming' => $counts->coming->total,
                    // Of those coming, the ones covering an open spot: not enrolled in the class.
                    'claimed' => $counts->claimed->total,
                    'visitors' => $counts->visitors,
                    'missing' => $counts->missing,
                ],
                'has_recap' => $recaps->has($s->id),
                // Not only notes.
                'has_video' => $recaps->get($s->id, false),
                'can_add_recap' => $this->recaps->canAdd($s),
            ] + ($extra ? $extra($s) : []);
        })->values()->all();
    }

    /**
     * One session with its full roster: role and absence notice per student,
     * who covers an open spot, who visits and who is on a pause. Only
     * managers get the emails and what visitors pay.
     *
     * @return array<string, mixed>
     */
    public function detail(Request $request, ClassSession $session, bool $manager): array
    {
        $session->loadMissing(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday', 'term']);
        $roster = $this->roster->of($session);
        $couples = $this->couples->on(collect([$session]))[$session->id];
        $coming = $roster->coming();

        $students = $roster->enrolments
            ->sortBy(fn (Enrolment $e) => [self::ROLE_ORDER[$e->role?->value] ?? 3, $e->user->name])
            ->map(fn (Enrolment $e) => [
                'user_id' => $e->user_id,
                'name' => $e->user->name,
                ...($manager ? ['email' => $e->user->email] : []),
                'role' => $e->role?->value,
                // Who they dance with in this class, and whether that person is expected too.
                'partner' => ($c = $couples->first(fn (ClassCouple $c) => $c->has($e->user_id))) ? [
                    'user_id' => $c->partnerIdOf($e->user_id),
                    'name' => $c->partnerOf($e->user_id)->name,
                    'coming' => $coming->contains($c->partnerIdOf($e->user_id)),
                ] : null,
                'absence' => ($a = $roster->absences->get($e->user_id)) ? [
                    'id' => $a->id,
                    'late' => $a->late,
                    'noticed_at' => $a->noticed_at->toIso8601ZuluString(),
                    'by_manager' => $a->recorded_by !== null && $a->recorded_by !== $a->user_id,
                    // Marked after the class started (by a manager or a teacher): didn't come, no notice.
                    'no_show' => TeacherAccess::isNoShow($a, $session),
                    // Recorded by whoever is looking: they can take it back.
                    'mine' => $a->recorded_by !== null && $a->recorded_by === $request->user()?->id,
                ] : null,
            ])
            ->values();

        return (new SessionResource($session))->resolve($request) + [
            'term' => ['id' => $session->term->id, 'name' => $session->term->name],
            'deadline' => $this->absences->deadline($session)->toIso8601ZuluString(),
            'notice_hours' => $this->absences->noticeHours(),
            'counts' => $roster->counts(),
            'students' => $students,
            // Students from other classes covering an open spot, with the level they dance at.
            'covering' => $this->roster->covering($roster),
            // People without an account who come to this date only.
            'visitors' => $roster->visitors->toBase()->map(fn (SessionVisitor $v) => [
                'id' => $v->id,
                'name' => $v->name,
                'role' => $v->role?->value,
                'note' => $v->note,
                // Added by whoever is looking: a teacher can take back only those.
                'mine' => $v->added_by !== null && $v->added_by === $request->user()?->id,
                // Empty: the class's price for a single class.
                ...($manager ? ['price' => $v->price] : []),
            ])->values(),
            ...($manager ? ['visit_price' => $session->term->visitPriceOf($session->dance_class_id)] : []),
            // How many the class takes in this term; visitors can take the date over it.
            'limit' => $this->limits->on($session),
            // On a pause that day (an injury, a trip): not expected, their spot is free.
            'paused' => $roster->paused->map(fn (Enrolment $e) => ['user_id' => $e->user_id, 'name' => $e->user->name])->sortBy('name')->values(),
        ] + $this->recaps->forSession($session);
    }
}
