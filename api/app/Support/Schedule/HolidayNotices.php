<?php

namespace App\Support\Schedule;

use App\Enums\CancelReason;
use App\Enums\NoticeGroup;
use App\Mail\ClassesBackOn;
use App\Mail\HolidayClosed;
use App\Models\ClassSession;
use App\Models\Holiday;
use App\Models\User;
use App\Support\Attendance\SessionRoster;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * What a holiday does before it is saved (the class dates it cancels, the ones
 * it puts back on, and how many people that touches), and the notice about it:
 * one per person with all their dates, not one per class.
 */
class HolidayNotices
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly SessionRoster $roster,
        private readonly Notices $notices,
        private readonly OffAndOn $offAndOn,
        private readonly ClassPage $page,
    ) {}

    /**
     * The class dates from now on that a holiday between these days would
     * cancel; the ones cancelled already are left out.
     *
     * @return Collection<int, ClassSession>
     */
    public function cancelledBy(CarbonImmutable $from, CarbonImmutable $to): Collection
    {
        return $this->upcoming($from, $to)->whereNull('cancel_reason')->get()->toBase();
    }

    /**
     * The class dates from now on that take place again when a saved holiday
     * moves to these days, or is removed (no days); the ones another holiday
     * covers stay cancelled.
     *
     * @return Collection<int, ClassSession>
     */
    public function restoredBy(Holiday $holiday, ?CarbonImmutable $from = null, ?CarbonImmutable $to = null): Collection
    {
        $covered = Holiday::query()->whereKeyNot($holiday->id)->get()
            ->map(fn (Holiday $h) => [$h->starts_on->toDateString(), $h->ends_on->toDateString()]);
        if ($from && $to) {
            $covered->push([$from->toDateString(), $to->toDateString()]);
        }

        return $this->upcoming($holiday->starts_on, $holiday->ends_on)->where('cancel_reason', CancelReason::Holiday)->get()->toBase()
            ->reject(fn (ClassSession $s) => $covered->contains(fn (array $days) => $s->date->toDateString() >= $days[0] && $s->date->toDateString() <= $days[1]))
            ->values();
    }

    /** @return Builder<ClassSession> */
    private function upcoming(CarbonImmutable $from, CarbonImmutable $to): Builder
    {
        return ClassSession::query()
            ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'danceClass.teachers', 'room'])
            ->whereBetween('date', [$from->max($this->scheduler->today())->toDateString(), $to->toDateString()])
            ->where('starts_at', '>', CarbonImmutable::now())
            ->orderBy('starts_at');
    }

    /**
     * The people of these dates with an account that is on, and which of the
     * dates are theirs: students in the class or covering a spot, and those who teach it.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return array{students: array<int, non-empty-list<ClassSession>>, teachers: array<int, non-empty-list<ClassSession>>} by user id
     */
    public function people(Collection $sessions): array
    {
        $rosters = $this->roster->load($sessions);
        $people = ['students' => [], 'teachers' => []];
        foreach ($sessions as $session) {
            foreach ($rosters[$session->id]->people() as $id) {
                $people['students'][$id][] = $session;
            }
            foreach ($session->teachersThatDay() as $teacher) {
                $people['teachers'][$teacher->id][] = $session;
            }
        }
        $active = User::query()->where('active', true)
            ->whereIn('id', [...array_keys($people['students']), ...array_keys($people['teachers'])])->pluck('id')->flip()->all();

        return array_map(fn (array $list) => array_intersect_key($list, $active), $people);
    }

    /**
     * Tells people which of their classes the holiday cancels.
     *
     * @param  Collection<int, ClassSession>  $sessions  from cancelledBy(), read before saving the holiday
     * @return int how many people it is on its way to
     */
    public function notify(Holiday $holiday, Collection $sessions): int
    {
        [$first, $last] = [$holiday->starts_on->toDateString(), $holiday->ends_on->toDateString()];

        return $this->send($sessions, OffAndOn::OFF, fn (array $dates, array $ids, bool $forTeacher) => new HolidayClosed($holiday->name, $first, $last, $ids, $forTeacher));
    }

    /**
     * Tells people which of their classes take place after all.
     *
     * @param  Collection<int, ClassSession>  $sessions  from restoredBy(), read before saving or deleting the holiday
     * @return int how many people it is on its way to
     */
    public function notifyBackOn(Collection $sessions): int
    {
        return $this->send($sessions, OffAndOn::ON, fn (array $dates, array $ids, bool $forTeacher, ?int $after) => (new ClassesBackOn($ids, null, $forTeacher))->heldAt($dates)->after($after));
    }

    /**
     * One notice per person, the way each chose.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @param  OffAndOn::OFF|OffAndOn::ON  $news
     * @param  Closure(non-empty-list<ClassSession>, non-empty-list<int>, bool, ?int): (HolidayClosed|ClassesBackOn)  $mail  given their class dates and the ids, whether it is for a teacher, and the notice of the opposite that may be leaving now
     */
    private function send(Collection $sessions, string $news, Closure $mail): int
    {
        if ($sessions->isEmpty()) {
            return 0;
        }
        $people = $this->people($sessions);
        $users = User::query()->whereIn('id', [...array_keys($people['students']), ...array_keys($people['teachers'])])->with('pushDevices')->get()->keyBy('id');
        Notices::hold($users);
        $sent = 0;
        foreach ($people as $role => $list) {
            foreach ($list as $id => $dates) {
                ['tell' => $ids, 'after' => $after] = $this->offAndOn->toTell($users[$id], $news, array_map(fn (ClassSession $s) => $s->id, $dates));
                $dates = array_values(array_filter($dates, fn (ClassSession $s) => in_array($s->id, $ids, true)));
                if ($ids === [] || $dates === []) {
                    continue;
                }
                $teaching = $role === 'teachers';
                // Pointless once their last date has gone by.
                $notice = $this->notices->tell($users[$id], $mail($dates, $ids, $teaching, $after)->opening($this->page->ofAll($dates, $users[$id], $teaching)),
                    NoticeGroup::Classes, $news === OffAndOn::OFF ? 'cancellation' : 'back_on', $dates[array_key_last($dates)]->starts_at);
                if ($notice !== null) {
                    $this->offAndOn->told($users[$id], $news, $ids, $notice->id);
                }
                $sent += (int) Notices::leaves($notice);
            }
        }

        return $sent;
    }
}
