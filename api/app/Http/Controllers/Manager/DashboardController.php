<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Models\User;
use App\Support\Attendance\Absences;
use App\Support\Attendance\OpenSpots;
use App\Support\Attendance\SessionRoster;
use App\Support\Enrolment\TermChange;
use App\Support\Mail\SchoolMail;
use App\Support\Partners\PartnerRequests;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\TeacherAway;
use App\Support\System\SetupProgress;
use App\Support\Waitlist\WaitlistOverview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Sessions from today to the end of the week (or a given range), with who is coming. */
class DashboardController extends Controller
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly SessionRoster $roster,
        private readonly Absences $absences,
        private readonly OpenSpots $spots,
        private readonly SetupProgress $setup,
        private readonly PartnerRequests $partners,
        private readonly TeacherAway $teachers,
        private readonly TermChange $termChange,
        private readonly WaitlistOverview $waitlist,
    ) {}

    /**
     * @response array{
     *   today: string,
     *   timezone: string,
     *   notice_hours: int,
     *   data: list<SessionResource&array{
     *     deadline: string,
     *     counts: array{
     *       enrolled: array{leader: int, follower: int, both: int, total: int},
     *       absent: array{leader: int, follower: int, both: int, total: int, late: int},
     *       claimed: array{leader: int, follower: int, total: int},
     *       visitors: int,
     *       coming: array{leader: int, follower: int, both: int, total: int},
     *       missing: array{role: 'leader'|'follower', count: int}|null
     *     },
     *     open_spots: array{role: 'leader'|'follower', count: int}|null,
     *     covering: list<array{id: int, user_id: int, name: string, role: 'leader'|'follower', claimed_at: string, by_school: bool, level: string|null, higher_level: bool}>
     *   }>,
     *   attention: array{
     *     pending_invitations: int,
     *     mail_configured: bool,
     *     partner_requests: int,
     *     teachers_away: list<array{session_id: int, date: string, start: string, class: string, teacher: string}>,
     *     waitlist: list<array{class_id: int, class: string, weekday: int, starts_at: string, term: array{id: int, name: string}, free: int, waiting: int}>,
     *     term_change: array{term: string, ends_on: string, next: string|null, unanswered: int, to_enrol: int}|null
     *   },
     *   setup: array{
     *     disciplines: bool,
     *     rooms: bool,
     *     term: bool,
     *     classes: bool,
     *     email: bool,
     *     contact: bool,
     *     scheduled_task: bool,
     *     students: bool,
     *     invitations: bool,
     *     example_removed: bool|null
     *   }
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate([
            'days' => ['sometimes', 'integer', 'min:1', 'max:14'],
        ]);
        $today = $this->scheduler->today();
        $to = $today->addDays(($data['days'] ?? 7) - 1);

        $sessions = ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])
            ->whereBetween('date', [$today->toDateString(), $to->toDateString()])
            ->orderBy('starts_at')
            ->get();
        $rosters = $this->roster->load($sessions);
        $covering = $this->roster->coveringAll($rosters);

        return response()->json([
            'today' => $today->toDateString(),
            'timezone' => $this->scheduler->timezone(),
            'notice_hours' => $this->absences->noticeHours(),
            'data' => $sessions->map(function (ClassSession $s) use ($request, $rosters, $covering) {
                $counts = $rosters[$s->id]->counts();

                return (new SessionResource($s))->resolve($request) + [
                    'deadline' => $this->absences->deadline($s)->toIso8601ZuluString(),
                    'counts' => $counts,
                    'open_spots' => $this->spots->open($s, $counts),
                    'covering' => $covering[$s->id],
                ];
            })->values(),
            // Things outside the sessions that need the manager, for "Needs attention".
            'attention' => [
                'pending_invitations' => User::query()->where('role', Role::Student->value)->where('active', true)->whereNotNull('invited_at')->count(),
                'mail_configured' => SchoolMail::configured(),
                // Students both agreed to be linked as a couple.
                'partner_requests' => $this->partners->toApprove(),
                // Dates whose teacher can't come, still to sort out.
                'teachers_away' => $this->teachers->toSortOut(),
                // Classes with a free place and someone waiting for it.
                'waitlist' => $this->waitlist->withPlaces(),
                // The term is ending: what is left of the change to the next one.
                'term_change' => $this->termChange->attention(),
            ],
            // The first steps for "Getting started".
            'setup' => $this->setup->steps(),
        ]);
    }
}
