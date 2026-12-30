<?php

namespace App\Http\Controllers\Manager;

use App\Enums\SessionStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\RecapResource;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Models\SpotClaim;
use App\Rules\ShortRange;
use App\Support\Attendance\HeldSpots;
use App\Support\Attendance\NotComing;
use App\Support\Attendance\OpenSpots;
use App\Support\Attendance\RosterView;
use App\Support\Attendance\SpotAlerts;
use App\Support\Schedule\Cancellations;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\TeacherAway;
use App\Support\Schedule\TimetableLock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Arr;
use Illuminate\Validation\Rule;

/** The calendar of dated sessions, and one-off changes to a single session. */
class ClassSessionController extends Controller
{
    public function __construct(private readonly SchoolClock $clock) {}

    /**
     * Sessions in a date range, with who is coming, so the calendar can show
     * attendance and mark classes short of a role.
     *
     * @response array{
     *   data: list<SessionResource&array{
     *     counts: array{enrolled: int, coming: int, claimed: int, visitors: int, missing: array{role: 'leader'|'follower', count: int}|null},
     *     has_recap: bool,
     *     has_video: bool,
     *     can_add_recap: bool
     *   }>,
     *   timezone: string
     * }
     */
    public function index(Request $request, RosterView $view): JsonResponse
    {
        $data = $request->validate(ShortRange::rules());

        $sessions = ClassSession::query()
            ->with(SessionResource::WITH)
            ->whereBetween('date', [$data['from'], $data['to']])
            ->orderBy('starts_at')
            ->get();

        return response()->json([
            'data' => $view->calendar($request, $sessions),
            'timezone' => $this->clock->timezone(),
        ]);
    }

    /**
     * One session with its full roster: role, and absence notice if any, per student.
     *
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
     *       email: string,
     *       role: 'leader'|'follower'|'both'|null,
     *       partner: array{user_id: int, name: string, coming: bool}|null,
     *       absence: array{id: int, late: bool, by_manager: bool, no_show: bool, mine: bool}|null
     *     }>,
     *     covering: list<array{id: int, user_id: int, name: string, role: 'leader'|'follower', claimed_at: string, by_school: bool, level: string|null, higher_level: bool}>,
     *     visitors: list<array{id: int, name: string, role: 'leader'|'follower'|'both'|null, note: string|null, mine: bool, price: float|null}>,
     *     visit_price: float|null,
     *     limit: int|null,
     *     paused: list<array{user_id: int, name: string}>,
     *     recap: RecapResource|null,
     *     can_add_recap: bool,
     *     can_add_note: bool,
     *     open_spots: array{role: 'leader'|'follower', count: int}|null,
     *     teachers_away: list<array{id: int, user_id: int, name: string, note: string|null, handled: bool, replaced: bool}>,
     *     previous_id: int|null,
     *     next_id: int|null
     *   }
     * }
     */
    public function show(Request $request, ClassSession $session, RosterView $view, OpenSpots $spots, TeacherAway $away): JsonResponse
    {
        $detail = $view->detail($request, $session, manager: true);

        return response()->json(['data' => $detail + [
            'open_spots' => $spots->open($session, $detail['counts']),
            // Teachers who said they can't teach it.
            'teachers_away' => $away->on(collect([$session]))[$session->id] ?? [],
            // The dates before and after of the same weekly class, to step through it.
            'previous_id' => ClassSession::query()->where('dance_class_id', $session->dance_class_id)
                ->where('starts_at', '<', $session->starts_at)->orderByDesc('starts_at')->value('id'),
            'next_id' => ClassSession::query()->where('dance_class_id', $session->dance_class_id)
                ->where('starts_at', '>', $session->starts_at)->orderBy('starts_at')->value('id'),
        ]]);
    }

    /** A manager frees a spot someone took, for example when they say they cannot come after all. */
    public function releaseSpot(Request $request, SpotClaim $claim, NotComing $notComing): Response
    {
        abort_if($claim->released_at !== null, 404);
        $notComing->giveBack($claim, $request->user());

        return response()->noContent();
    }

    /**
     * Cancel or restore one date, or block its open spots. Cancelling a class
     * that has not ended, or putting it back on, emails the students expected
     * at it, with an optional note, unless the manager chooses not to
     * ("notify": false). Back on, students of the class who had taken a spot
     * in another one at that hour give it back ("spots_freed" says how many).
     */
    public function update(Request $request, ClassSession $session, Cancellations $cancellations, SpotAlerts $alerts, HeldSpots $held): JsonResponse
    {
        $data = $request->validate([
            'status' => ['sometimes', Rule::enum(SessionStatus::class)],
            'open_spots_blocked' => ['sometimes', 'boolean'],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
            'notify' => ['sometimes', 'boolean'],
        ]);
        [$session, $emails, $freed] = TimetableLock::change(function () use ($request, $session, $data, $cancellations, $held) {
            $session = ClassSession::query()->findOrFail($session->id);
            $before = $session->status;
            match ($data['status'] ?? null) {
                SessionStatus::Cancelled->value => $cancellations->cancel($session),
                SessionStatus::Scheduled->value => $cancellations->putBackOn($session),
                default => null,
            };
            $session->update(Arr::only($data, 'open_spots_blocked'));
            $session->load(SessionResource::WITH);
            $backOn = $before === SessionStatus::Cancelled && $session->status === SessionStatus::Scheduled;
            // Before the emails: whoever loses their spot here is not told that they are expected.
            $freed = $backOn ? $held->releaseClashes(collect([$session]), $request->user()->id) : 0;

            return [$session, $session->status !== $before ? $this->tell($session, $data, $cancellations) : null, $freed];
        });
        if (($data['open_spots_blocked'] ?? null) === false) {
            $alerts->soon($session);
        }

        return (new SessionResource($session))->additional([
            /** @var array{sent: int, teachers: int, mail_configured: bool}|null */
            'emails' => $emails,
            /** @var int */
            'spots_freed' => $freed,
        ])->response();
    }

    /**
     * Emails whoever is expected at a class that has just been cancelled or put back on.
     *
     * @param  array<string, mixed>  $data
     * @return array{sent: int, teachers: int, mail_configured: bool}|null
     */
    private function tell(ClassSession $session, array $data, Cancellations $cancellations): ?array
    {
        if (! ($data['notify'] ?? true) || ! $session->ends_at->isFuture()) {
            return null;
        }
        $note = $data['note'] ?? null;

        return $session->status === SessionStatus::Cancelled ? $cancellations->notify($session, $note) : $cancellations->notifyBackOn($session, $note);
    }
}
