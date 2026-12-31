<?php

namespace App\Support\Schedule;

use App\Enums\CancelReason;
use App\Enums\SessionStatus;
use App\Mail\ClassesBackOn;
use App\Mail\SessionCancelled;
use App\Models\ClassSession;
use App\Models\Holiday;
use App\Models\User;
use App\Support\Attendance\Rosters;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Closure;

/**
 * A manager cancels one date or puts it back on, and the students expected at
 * it and the teachers of that day are told.
 */
class Cancellations
{
    public function __construct(
        private readonly Rosters $rosters,
        private readonly DateChanges $dates,
        private readonly Notices $notices,
        private readonly OffAndOn $offAndOn,
        private readonly ClassPage $page,
    ) {}

    /** Once saved, notify() tells people. */
    public function cancel(ClassSession $session): void
    {
        $session->update(['status' => SessionStatus::Cancelled, 'cancel_reason' => CancelReason::Manual, 'holiday_id' => null]);
    }

    /** Not on a holiday, nor when another class was moved to its room and hour meanwhile. */
    public function putBackOn(ClassSession $session): void
    {
        $day = $session->date->toDateString();
        abort_if(Holiday::query()->where('starts_on', '<=', $day)->where('ends_on', '>=', $day)->exists(), 422, __('school.session_on_holiday'));
        $busy = $session->status === SessionStatus::Cancelled ? $this->dates->roomBusy($session, $session->place()->id) : null;
        abort_if($busy !== null, 422, $busy ?? '');
        $session->update(['status' => SessionStatus::Scheduled, 'cancel_reason' => null, 'holiday_id' => null]);
    }

    /**
     * It was just cancelled.
     *
     * @return array{sent: int, teachers: int, mail_configured: bool}
     */
    public function notify(ClassSession $session, ?string $note): array
    {
        return $this->send($session, OffAndOn::OFF, fn (bool $forTeacher) => new SessionCancelled($session, $note, $forTeacher));
    }

    /**
     * It was cancelled and takes place after all: for whoever was told
     * that it was cancelled, or should have been.
     *
     * @return array{sent: int, teachers: int, mail_configured: bool}
     */
    public function notifyBackOn(ClassSession $session, ?string $note): array
    {
        return $this->send($session, OffAndOn::ON, fn (bool $forTeacher, ?int $after) => (new ClassesBackOn([$session->id], $note, $forTeacher))->heldAt([$session])->after($after));
    }

    /**
     * One notice per person, the way each chose; the first ones leave right
     * after the response. "sent" counts the students it is on its way to,
     * "teachers" the teachers.
     *
     * @param  OffAndOn::OFF|OffAndOn::ON  $news
     * @param  Closure(bool, ?int): (SessionCancelled|ClassesBackOn)  $mail  given whether it is for a teacher, and the notice of the opposite that may be leaving now
     * @return array{sent: int, teachers: int, mail_configured: bool}
     */
    private function send(ClassSession $session, string $news, Closure $mail): array
    {
        $session->loadMissing(['danceClass.discipline', 'danceClass.level', 'danceClass.room']);

        [$students, $teachers] = $this->rosters->toTell($session);
        Notices::hold($students, $teachers);
        $told = [];
        foreach ([[$students, false], [$teachers, true]] as [$people, $teaching]) {
            $told[] = $people->filter(function (User $user) use ($session, $news, $mail, $teaching) {
                ['tell' => $dates, 'after' => $after] = $this->offAndOn->toTell($user, $news, [$session->id]);
                if ($dates === []) {
                    return false;
                }
                // Pointless once the class would have started.
                $notice = $this->notices->tell($user, $mail($teaching, $after)->opening($this->page->of($session, $user, $teaching)), $session->starts_at);
                if ($notice !== null) {
                    $this->offAndOn->told($user, $news, $dates, $notice->id);
                }

                return Notices::leaves($notice);
            })->count();
        }

        return ['sent' => $told[0], 'teachers' => $told[1], 'mail_configured' => SchoolMail::configured()];
    }
}
