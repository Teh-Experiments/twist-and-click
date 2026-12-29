<?php

namespace App\Http\Controllers\Manager;

use App\Enums\CancelReason;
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
use App\Support\Schedule\DateChanges;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\TeacherAway;
use App\Support\Schedule\Timetable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** The calendar of dated sessions, and one-off changes to a single session. */
class ClassSessionController extends Controller
{
    public function __construct(private readonly SessionScheduler $scheduler) {}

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
        $data = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from', new ShortRange],
        ]);

        $sessions = ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])
            ->whereBetween('date', [$data['from'], $data['to']])
            ->orderBy('starts_at')
            ->get();

        return response()->json([
            'data' => $view->calendar($request, $sessions),
            'timezone' => $this->scheduler->timezone(),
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
     *       absence: array{id: int, late: bool, noticed_at: string, by_manager: bool, no_show: bool, mine: bool}|null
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
    public function update(Request $request, ClassSession $session, Cancellations $cancellations, SpotAlerts $alerts, DateChanges $dates, HeldSpots $held): JsonResponse
    {
        $data = $request->validate([
            'status' => ['sometimes', Rule::enum(SessionStatus::class)],
            'open_spots_blocked' => ['sometimes', 'boolean'],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
            'notify' => ['sometimes', 'boolean'],
        ]);
        [$session, $emails, $freed] = Timetable::change(function () use ($request, $session, $data, $cancellations, $dates, $held) {
            $session = ClassSession::query()->findOrFail($session->id);
            $before = $session->status;
            $this->saved($session, $data, $dates);
            $backOn = $before === SessionStatus::Cancelled && $session->status === SessionStatus::Scheduled;
            // Before the emails: whoever loses their spot here is not told that they are expected.
            $freed = $backOn ? $held->releaseClashes(collect([$session]), $request->user()->id) : 0;

            return [$session, $session->status !== $before ? $this->tell($session, $data, $cancellations) : null, $freed];
        });
        if (($data['open_spots_blocked'] ?? null) === false) {
            $alerts->soon($session);
        }

        return (new SessionResource($session))->additional([
            /** @var array{sent: int, teachers: int, failed: int, mail_configured: bool}|null */
            'emails' => $emails,
            /** @var int */
            'spots_freed' => $freed,
        ])->response();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function saved(ClassSession $session, array $data, DateChanges $dates): void
    {
        $before = $session->status;

        if (isset($data['status'])) {
            $status = SessionStatus::from($data['status']);
            if ($status === SessionStatus::Cancelled) {
                $session->fill(['status' => $status, 'cancel_reason' => CancelReason::Manual, 'holiday_id' => null]);
            } else {
                abort_if($this->scheduler->holidayOn($session->date) !== null, 422, __('school.session_on_holiday'));
                // Another class may have been moved there meanwhile.
                $busy = $before === SessionStatus::Cancelled ? $dates->roomBusy($session, $session->place()->id) : null;
                abort_if($busy !== null, 422, $busy ?? '');
                $session->fill(['status' => $status, 'cancel_reason' => null, 'holiday_id' => null]);
            }
        }

        if (array_key_exists('open_spots_blocked', $data)) {
            $session->open_spots_blocked = $data['open_spots_blocked'];
        }

        $session->save();
        $session->load(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday']);
    }

    /**
     * Emails whoever is expected at a class that has just been cancelled or put back on.
     *
     * @param  array<string, mixed>  $data
     * @return array{sent: int, teachers: int, failed: int, mail_configured: bool}|null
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
