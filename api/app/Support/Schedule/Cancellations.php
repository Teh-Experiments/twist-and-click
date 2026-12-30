<?php

namespace App\Support\Schedule;

use App\Enums\NoticeGroup;
use App\Mail\ClassesBackOn;
use App\Mail\SessionCancelled;
use App\Models\ClassSession;
use App\Models\User;
use App\Support\Attendance\SessionRoster;
use App\Support\Mail\SchoolMail;
use App\Support\Push\Notices;
use Closure;
use Illuminate\Support\Collection;

/**
 * Tells the students expected at a session when a manager cancels it or puts
 * it back on, and the teachers of that day who have an account.
 */
class Cancellations
{
    public function __construct(
        private readonly SessionRoster $roster,
        private readonly Notices $notices,
        private readonly OffAndOn $offAndOn,
        private readonly ClassPage $page,
    ) {}

    /**
     * Everyone who would have come: the students in the class on that date
     * (also those who reported an absence, so they know) and those who took
     * an open spot in it.
     *
     * @return Collection<int, User>
     */
    public function recipients(ClassSession $session): Collection
    {
        return User::query()->whereIn('id', $this->roster->of($session)->people())->where('active', true)->with('pushDevices')->orderBy('name')->get();
    }

    /**
     * Those who teach it that day, with an account that is on.
     *
     * @return Collection<int, User>
     */
    public function teachers(ClassSession $session): Collection
    {
        $ids = $session->teachersThatDay()->pluck('id');

        return User::query()->whereIn('id', $ids)->where('active', true)->with('pushDevices')->orderBy('name')->get();
    }

    /**
     * The class is cancelled.
     *
     * @return array{sent: int, teachers: int, failed: int, mail_configured: bool}
     */
    public function notify(ClassSession $session, ?string $note): array
    {
        return $this->send($session, OffAndOn::OFF, fn (bool $forTeacher) => new SessionCancelled($session, $note, $forTeacher));
    }

    /**
     * The class was cancelled and takes place after all: for whoever was told
     * that it was cancelled, or should have been.
     *
     * @return array{sent: int, teachers: int, failed: int, mail_configured: bool}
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
     * @return array{sent: int, teachers: int, failed: int, mail_configured: bool}
     */
    private function send(ClassSession $session, string $news, Closure $mail): array
    {
        $session->loadMissing(['danceClass.discipline', 'danceClass.level', 'danceClass.room']);

        [$students, $teachers] = [$this->recipients($session), $this->teachers($session)];
        Notices::hold($students, $teachers);
        $told = [];
        foreach ([[$students, false], [$teachers, true]] as [$people, $teaching]) {
            $told[] = $people->filter(function (User $user) use ($session, $news, $mail, $teaching) {
                ['tell' => $dates, 'after' => $after] = $this->offAndOn->toTell($user, $news, [$session->id]);
                if ($dates === []) {
                    return false;
                }
                // Pointless once the class would have started.
                $notice = $this->notices->tell($user, $mail($teaching, $after)->opening($this->page->of($session, $user, $teaching)),
                    NoticeGroup::Classes, $news === OffAndOn::OFF ? 'cancellation' : 'back_on', $session->starts_at);
                if ($notice !== null) {
                    $this->offAndOn->told($user, $news, $dates, $notice->id);
                }

                return Notices::leaves($notice);
            })->count();
        }

        return ['sent' => $told[0], 'teachers' => $told[1], 'failed' => 0, 'mail_configured' => SchoolMail::configured()];
    }
}
