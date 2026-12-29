<?php

namespace App\Http\Controllers\Teacher;

use App\Enums\TeacherScope;
use App\Http\Controllers\Controller;
use App\Http\Resources\RecapResource;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Rules\ShortRange;
use App\Support\Attendance\RosterView;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\TeacherAccess;
use App\Support\Schedule\TeacherAway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * A teacher's calendar: the dates of the classes they see, and one date with
 * who is coming. Students appear by name and role only: a teacher needs no
 * email or phone to run the class.
 */
class TeacherCalendarController extends Controller
{
    public function __construct(private readonly SessionScheduler $scheduler, private readonly TeacherAccess $access, private readonly TeacherAway $away) {}

    /**
     * @response array{
     *   data: list<SessionResource&array{
     *     counts: array{enrolled: int, coming: int, claimed: int, visitors: int, missing: array{role: 'leader'|'follower', count: int}|null},
     *     has_recap: bool,
     *     has_video: bool,
     *     can_add_recap: bool,
     *     mine: bool,
     *     away: bool
     *   }>,
     *   timezone: string,
     *   scope: TeacherScope
     * }
     */
    public function sessions(Request $request, RosterView $view): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', new ShortRange],
        ]);

        $teacher = $request->user();
        $sessions = $this->access->sessions(ClassSession::query(), $teacher)
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])
            ->whereBetween('date', [$data['from'], $data['to']])
            ->orderBy('starts_at')
            ->get();
        $away = $this->away->on($sessions);

        return response()->json([
            'data' => $view->calendar($request, $sessions, fn (ClassSession $s) => [
                // They teach it that day, as opposed to only seeing it.
                'mine' => $s->isTaughtBy($teacher),
                // They said they can't teach it.
                'away' => collect($away[$s->id] ?? [])->contains('user_id', $teacher->id),
            ]),
            'timezone' => $this->scheduler->timezone(),
            'scope' => $teacher->teacher_scope?->value,
        ]);
    }

    /**
     * @response array{
     *   data: SessionResource&array{
     *     term: array{id: int, name: string},
     *     deadline: string,
     *     notice_hours: int,
     *     counts: array{
     *       enrolled: array{leader: int, follower: int, both: int, total: int},
     *       absent: array{leader: int, follower: int, both: int, total: int, late: int},
     *       claimed: array{leader: int, follower: int, total: int},
     *       visitors: int,
     *       coming: array{leader: int, follower: int, both: int, total: int},
     *       missing: array{role: 'leader'|'follower', count: int}|null
     *     },
     *     students: list<array{
     *       user_id: int,
     *       name: string,
     *       role: 'leader'|'follower'|'both'|null,
     *       partner: array{user_id: int, name: string, coming: bool}|null,
     *       absence: array{id: int, late: bool, noticed_at: string, by_manager: bool, no_show: bool, mine: bool}|null
     *     }>,
     *     covering: list<array{id: int, user_id: int, name: string, role: 'leader'|'follower', claimed_at: string, by_school: bool, level: string|null, higher_level: bool}>,
     *     visitors: list<array{id: int, name: string, role: 'leader'|'follower'|'both'|null, note: string|null, mine: bool}>,
     *     limit: int|null,
     *     paused: list<array{user_id: int, name: string}>,
     *     recap: RecapResource|null,
     *     can_add_recap: bool,
     *     can_add_note: bool,
     *     mine: bool,
     *     my_absence: array{id: int, user_id: int, name: string, note: string|null, handled: bool, replaced: bool}|null,
     *     previous_id: int|null,
     *     next_id: int|null
     *   }
     * }
     */
    public function show(Request $request, ClassSession $session, RosterView $view): JsonResponse
    {
        $teacher = $request->user();
        $this->access->ensureCanSee($teacher, $session);

        $visible = fn () => $this->access->sessions(ClassSession::query(), $teacher)->where('dance_class_id', $session->dance_class_id);

        return response()->json(['data' => $view->detail($request, $session, manager: false) + [
            'mine' => $session->isTaughtBy($teacher),
            // What they told the school, if they can't teach it.
            'my_absence' => collect($this->away->on(collect([$session]))[$session->id] ?? [])->firstWhere('user_id', $teacher->id),
            'previous_id' => $visible()->where('starts_at', '<', $session->starts_at)->orderByDesc('starts_at')->value('id'),
            'next_id' => $visible()->where('starts_at', '>', $session->starts_at)->orderBy('starts_at')->value('id'),
        ]]);
    }
}
