<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\ClassSession;
use App\Models\Holiday;
use App\Rules\ShortRange;
use App\Support\Attendance\HeldSpots;
use App\Support\Attendance\UntoldVisitors;
use App\Support\Mail\SchoolMail;
use App\Support\Schedule\HolidayNotices;
use App\Support\Schedule\SchoolClock;
use App\Support\Schedule\SessionScheduler;
use App\Support\Schedule\TimetableLock;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class HolidayController extends Controller
{
    /** Public, like NOTIFY, so the description of the API can read it. */
    public const RULES = [
        'name' => ['required', 'string', 'max:80'],
        'starts_on' => ['required', 'date_format:Y-m-d'],
        'ends_on' => ['required', 'date_format:Y-m-d', 'after_or_equal:starts_on'],
    ];

    /** A wrong year in the last day would cancel every class until then. */
    private const DAYS = 366;

    /** Email the students and teachers whose classes it cancels or puts back on. */
    public const NOTIFY = ['notify' => ['sometimes', 'boolean']];

    public function __construct(private readonly SchoolClock $clock, private readonly SessionScheduler $scheduler, private readonly HolidayNotices $notices, private readonly HeldSpots $held) {}

    /**
     * @response list<array{id: int, name: string, starts_on: string, ends_on: string, sessions_count: int}>
     */
    public function index(): JsonResponse
    {
        // With the number of class dates each one cancels.
        return response()->json(Holiday::query()->withCount('sessions')->orderByDesc('starts_on')->get());
    }

    /**
     * What a holiday between two days would do, for the form to show before
     * saving: the class dates it cancels, besides the ones cancelled already,
     * the ones that take place again when a saved holiday (holiday_id) changes
     * to those days, how many students and teachers they touch, whether they
     * can be emailed, and the visitors, who can't. A saved holiday with no days: what deleting it does.
     */
    public function preview(Request $request): JsonResponse
    {
        $data = $request->validate([
            'starts_on' => ['required_without:holiday_id', 'required_with:ends_on', 'date_format:Y-m-d'],
            'ends_on' => ['required_without:holiday_id', 'required_with:starts_on', 'date_format:Y-m-d', 'after_or_equal:starts_on', $this->upToAYear()],
            'holiday_id' => ['sometimes', 'integer', 'exists:holidays,id'],
        ]);
        $from = isset($data['starts_on']) ? CarbonImmutable::parse($data['starts_on']) : null;
        $to = isset($data['ends_on']) ? CarbonImmutable::parse($data['ends_on']) : null;
        $sessions = $from && $to ? $this->notices->cancelledBy($from, $to) : collect();
        $restored = isset($data['holiday_id'])
            ? $this->notices->restoredBy(Holiday::query()->findOrFail((int) $data['holiday_id']), $from, $to)
            : collect();
        $people = $this->notices->people($sessions->concat($restored));

        return response()->json([
            'sessions' => $this->listed($sessions),
            'restored' => $this->listed($restored),
            'students' => count($people['students']),
            'teachers' => count($people['teachers']),
            'mail_configured' => SchoolMail::configured(),
            'visitors' => UntoldVisitors::of($sessions->concat($restored)),
        ]);
    }

    private function upToAYear(): ShortRange
    {
        return new ShortRange('starts_on', self::DAYS, 'school.holiday_too_long');
    }

    /**
     * @param  Collection<int, ClassSession>  $sessions
     * @return list<array{id: int, date: string, start: string, name: string}>
     */
    private function listed(Collection $sessions): array
    {
        return $sessions->map(fn (ClassSession $s) => [
            'id' => $s->id,
            'date' => $s->date->toDateString(),
            'start' => $this->clock->hour($s->starts_at),
            'name' => $s->danceClass->title(' · '),
        ])->values()->all();
    }

    /**
     * @response JsonResponse<array{id: int, name: string, starts_on: string, ends_on: string, emails: int|null}, 201>
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(self::RULES + self::NOTIFY);
        $request->validate(['ends_on' => $this->upToAYear()]);
        [$holiday, $sent] = $this->save(new Holiday, $data);

        return response()->json($holiday->toArray() + ['emails' => $sent], 201);
    }

    /**
     * @response array{id: int, name: string, starts_on: string, ends_on: string, emails: int|null}
     */
    public function update(Request $request, Holiday $holiday): JsonResponse
    {
        $data = $request->validate(self::RULES + self::NOTIFY);
        $request->validate(['ends_on' => $this->upToAYear()]);
        [$holiday, $sent] = $this->save($holiday, $data);

        return response()->json($holiday->toArray() + ['emails' => $sent]);
    }

    /**
     * Saves it and cancels or restores the classes it covers. With notify,
     * emails the people whose classes it cancels now, not the ones it already did,
     * and those whose classes take place again.
     *
     * @param  array<string, mixed>  $data
     * @return array{0: Holiday, 1: int|null} the holiday, and the emails on their way (null: none asked for)
     */
    private function save(Holiday $holiday, array $data): array
    {
        return TimetableLock::change(fn () => $this->saveNow($holiday->exists ? Holiday::query()->findOrFail($holiday->id) : new Holiday, $data));
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{0: Holiday, 1: int|null}
     */
    private function saveNow(Holiday $holiday, array $data): array
    {
        $same = Holiday::query()->whereKeyNot($holiday->id ?? 0)
            ->where('starts_on', $data['starts_on'])->where('ends_on', $data['ends_on'])->first();
        if ($same) {
            throw ValidationException::withMessages(['starts_on' => __('school.holiday_same', ['name' => $same->name])]);
        }
        $notify = (bool) ($data['notify'] ?? false);
        $old = $holiday->exists ? [$holiday->starts_on, $holiday->ends_on] : null;
        $restored = $old
            ? $this->notices->restoredBy($holiday, CarbonImmutable::parse($data['starts_on']), CarbonImmutable::parse($data['ends_on']))
            : collect();
        $holiday->fill(Arr::except($data, 'notify'));
        $cancelled = $notify ? $this->notices->cancelledBy($holiday->starts_on, $holiday->ends_on) : collect();
        $holiday->save();
        // Re-check both the old dates (may be classes again) and the new ones.
        $this->scheduler->applyHolidays(
            $old ? $old[0]->min($holiday->starts_on) : $holiday->starts_on,
            $old ? $old[1]->max($holiday->ends_on) : $holiday->ends_on,
        );
        $this->held->releaseClashes($restored, null);

        return [$holiday, $notify ? $this->notices->notify($holiday, $cancelled) + $this->notices->notifyBackOn($restored) : null];
    }

    /**
     * Deletes it, and its classes take place again. With notify, emails their
     * students and teachers. Answers with the emails on their way (null: none asked for).
     */
    public function destroy(Request $request, Holiday $holiday): JsonResponse
    {
        $notify = (bool) ($request->validate(self::NOTIFY)['notify'] ?? false);
        $sent = TimetableLock::change(function () use ($holiday, $notify) {
            $holiday = Holiday::query()->findOrFail($holiday->id);
            $restored = $this->notices->restoredBy($holiday);
            $holiday->delete();
            $this->scheduler->applyHolidays($holiday->starts_on, $holiday->ends_on);
            $this->held->releaseClashes($restored, null);

            return $notify ? $this->notices->notifyBackOn($restored) : null;
        });

        return response()->json([
            /** @var int|null */
            'emails' => $sent,
        ]);
    }
}
