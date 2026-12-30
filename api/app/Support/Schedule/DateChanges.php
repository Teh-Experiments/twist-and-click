<?php

namespace App\Support\Schedule;

use App\Enums\NoticeGroup;
use App\Enums\SessionStatus;
use App\Mail\SessionMoved;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Room;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

/**
 * Another time, length or room for one date of a weekly class. The date
 * keeps them when the weekly class changes later; choosing the usual ones
 * again puts it back in line with its class.
 *
 * @phpstan-type Times array{start: string, end: string, room: string}
 */
class DateChanges
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly Cancellations $cancellations,
        private readonly Notices $notices,
        private readonly ClassPage $page,
    ) {}

    /**
     * Changes the date; says whether anything did.
     *
     * @param  array{starts_at: string, duration_minutes: int, room_id: int}  $data
     */
    public function change(ClassSession $session, array $data): bool
    {
        abort_if($session->status !== SessionStatus::Scheduled, 422, __('school.date_cancelled'));
        abort_if($session->starts_at->isPast(), 422, __('school.date_started'));
        $usual = $session->danceClass->timesOn($session->date);
        // What is the same as every week stays the class's, and follows it.
        $session->fill([
            'own_starts_at' => $data['starts_at'] === $usual->starts_at ? null : $data['starts_at'],
            'own_duration_minutes' => $data['duration_minutes'] === $usual->duration_minutes ? null : $data['duration_minutes'],
            'own_room_id' => $data['room_id'] === $usual->room_id ? null : $data['room_id'],
        ]);
        $session->fill($this->scheduler->placement($session->danceClass, $session, $session->date));
        if (! $session->isDirty(['starts_at', 'ends_at', 'room_id'])) {
            return false;
        }
        $this->refuse($session, $data);
        $session->save();
        $session->unsetRelation('room');

        return true;
    }

    /**
     * What the class does on that day every other week; null for a date
     * that follows it, and for a past one, whose class may have changed since.
     *
     * @return array{start: string, end: string, duration_minutes: int, room: array{id: int, name: string}}|null
     */
    public function usual(ClassSession $session): ?array
    {
        if (! $session->hasOwnTimes() || $session->date->lessThan($this->scheduler->today())) {
            return null;
        }
        $times = $session->danceClass->timesOn($session->date);
        $start = CarbonImmutable::parse($session->date->toDateString().' '.$times->starts_at);

        return [
            'start' => $start->format('H:i'),
            'end' => $start->addMinutes($times->duration_minutes)->format('H:i'),
            'duration_minutes' => $times->duration_minutes,
            'room' => ['id' => $times->room->id, 'name' => $times->room->name],
        ];
    }

    /**
     * When and where a date is held now, as the email shows it.
     *
     * @return Times
     */
    public function times(ClassSession $session): array
    {
        $tz = $this->scheduler->timezone();

        return [
            'start' => $session->starts_at->setTimezone($tz)->format('H:i'),
            'end' => $session->ends_at->setTimezone($tz)->format('H:i'),
            'room' => $session->place()->name,
        ];
    }

    /**
     * Tells the students expected that day and the teachers of the class.
     *
     * @param  Times  $before
     * @return array{sent: int, teachers: int, mail_configured: bool}
     */
    public function notify(ClassSession $session, array $before, ?string $note): array
    {
        $after = $this->times($session);
        $students = $this->cancellations->recipients($session);
        $teachers = $this->cancellations->teachers($session);
        Notices::hold($students, $teachers);
        $told = [];
        foreach ([[$students, false], [$teachers, true]] as [$people, $teaching]) {
            // Pointless once the class has started.
            $told[] = $people->filter(fn (User $user) => Notices::leaves(
                $this->notices->tell($user, (new SessionMoved($session, $before, $after, $note, $teaching))->opening($this->page->of($session, $user, $teaching)), NoticeGroup::Classes, 'date_change', $session->starts_at),
            ))->count();
        }

        return ['sent' => $told[0], 'teachers' => $told[1], 'mail_configured' => SchoolMail::configured()];
    }

    /** @param  array{starts_at: string, duration_minutes: int, room_id: int}  $data */
    private function refuse(ClassSession $session, array $data): void
    {
        if ((new DanceClass($data))->endMinute() > 24 * 60) {
            throw ValidationException::withMessages(['duration_minutes' => __('school.class_past_midnight')]);
        }
        if ($session->starts_at->isPast()) {
            throw ValidationException::withMessages(['starts_at' => __('school.date_time_past')]);
        }
        if ($busy = $this->roomBusy($session, $data['room_id'])) {
            throw ValidationException::withMessages(['room_id' => $busy]);
        }
    }

    /** Says which class has the room at the date's time; null when it is free. */
    public function roomBusy(ClassSession $session, int $roomId): ?string
    {
        $other = ClassSession::query()->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room'])
            ->whereKeyNot($session->id)->where('date', $session->date->toDateString())
            ->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '<', $session->ends_at)->where('ends_at', '>', $session->starts_at)
            ->get()->first(fn (ClassSession $s) => $s->place()->id === $roomId);

        return $other === null ? null : (string) __('school.room_busy', [
            'time' => $this->times($other)['start'], 'class' => $other->danceClass->title(),
        ]);
    }
}
