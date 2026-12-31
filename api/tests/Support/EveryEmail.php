<?php

namespace Tests\Support;

use App\Mail\BoardNews;
use App\Mail\ClassesBackOn;
use App\Mail\CoveringForSchool;
use App\Mail\EmailChanged;
use App\Mail\EventNews;
use App\Mail\HolidayClosed;
use App\Mail\MovedToClass;
use App\Mail\PartnerNews;
use App\Mail\PlaceGiven;
use App\Mail\RenewalReminder;
use App\Mail\ScheduleChanged;
use App\Mail\SecurityNotice;
use App\Mail\SessionCancelled;
use App\Mail\SessionMoved;
use App\Mail\SpotFreed;
use App\Mail\SpotOpened;
use App\Mail\SpotsOnPause;
use App\Mail\TeacherCannotTeach;
use App\Mail\TeacherForClass;
use App\Mail\TeacherForDate;
use App\Mail\TestEmail;
use App\Mail\TwoFactorBlocked;
use App\Models\BoardPost;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Event;
use App\Models\Room;
use App\Models\Term;
use App\Models\User;
use App\Notifications\Invitation;
use App\Notifications\PasswordReset;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Mail\Mailable;
use Illuminate\Notifications\Notification;

/**
 * Every email the app sends, once for each way it can read, about a small
 * school with a Lindy hop class on Tuesdays. Written for a Monday 2027-01-04.
 * EveryEmailTest compares them with the texts in tests/Fixtures/emails.
 */
class EveryEmail
{
    private readonly User $ana;

    private readonly User $tom;

    private readonly User $mia;

    private readonly Term $term;

    private readonly DanceClass $class;

    /** @param  string  $locale  the language of a student, a teacher and a manager, who get the emails */
    public function __construct(string $locale)
    {
        $this->ana = User::factory()->create(['name' => 'Ana', 'email' => 'ana@example.com', 'locale' => $locale]);
        $this->tom = User::factory()->teacher()->create(['name' => 'Tom', 'email' => 'tom@example.com', 'locale' => $locale]);
        $this->mia = User::factory()->manager()->create(['name' => 'Mia', 'email' => 'mia@example.com', 'locale' => $locale]);
        $lindy = Discipline::query()->create(['name' => 'Lindy hop', 'partnered' => true]);
        $this->term = Term::query()->create(['name' => 'Winter 2027', 'starts_on' => '2027-01-11', 'ends_on' => '2027-06-30', 'period' => 'monthly']);
        $this->class = DanceClass::query()->create([
            'discipline_id' => $lindy->id, 'level_id' => $lindy->levels()->create(['name' => 'Intermediate', 'position' => 1])->id,
            'room_id' => Room::query()->create(['name' => 'Big room'])->id, 'weekday' => 2, 'starts_at' => '19:00', 'duration_minutes' => 60,
        ]);
        app(SessionScheduler::class)->syncAll();
    }

    /** @return array<string, array{User, Mailable|Notification}> who gets it and the email, by the name of its text */
    public function all(): array
    {
        $to = fn (User $user, array $emails) => array_map(fn (Mailable|Notification $email) => [$user, $email], $emails);

        return $to($this->ana, ['invitation, student' => new Invitation('TOKEN')])
            + $to($this->tom, ['invitation, teacher' => new Invitation('TOKEN')])
            + $to($this->mia, ['invitation, manager' => new Invitation('TOKEN')])
            + $to($this->ana, $this->account() + $this->classes() + $this->partners() + $this->board() + $this->events())
            + $to($this->tom, $this->teachers())
            + $to($this->mia, $this->managers());
    }

    /** @return array<string, Mailable|Notification> */
    private function account(): array
    {
        return [
            'password reset' => new PasswordReset('TOKEN'),
            'email address changed' => new EmailChanged('new@example.com'),
            'two-step login blocked' => new TwoFactorBlocked('203.0.113.7'),
        ];
    }

    /** @return array<string, Mailable> */
    private function classes(): array
    {
        $first = $this->session('2027-01-12');
        $times = ['start' => '19:00', 'end' => '20:00', 'room' => 'Big room'];
        $weekly = ['weekday' => 2, 'starts_at' => '19:00', 'duration_minutes' => 60, 'room' => 'Big room'];

        return [
            'class cancelled, student' => (new SessionCancelled($first, 'The floor is wet.'))->opening('student'),
            'class back on, student' => (new ClassesBackOn([$first->id], 'The floor is dry.'))->opening('student'),
            'classes back on, two' => (new ClassesBackOn($this->ids(2)))->opening('student'),
            'classes back on, many' => (new ClassesBackOn($this->ids(21)))->opening('student'),
            'holiday, one day' => (new HolidayClosed('Epiphany', '2027-01-12', '2027-01-12', $this->ids(1)))->opening('student'),
            'class moved, one day' => (new SessionMoved($first, $times, ['start' => '20:30', 'end' => '21:30', 'room' => 'Attic'], 'Just this once.'))->opening('student'),
            'timetable, new time' => new ScheduleChanged($this->class, $weekly, ['starts_at' => '19:30', 'duration_minutes' => 75] + $weekly, '2027-02-02'),
            'timetable, new day' => new ScheduleChanged($this->class, $weekly, ['weekday' => 4] + $weekly, '2027-02-04'),
            'timetable, new day, to a teacher' => new ScheduleChanged($this->class, $weekly, ['weekday' => 4] + $weekly, '2027-02-04', teaching: true),
            'timetable, new day, a date less' => new ScheduleChanged($this->class, $weekly, ['weekday' => 4] + $weekly, '2027-02-04', ['2027-02-02']),
            'timetable, new day, dates less' => new ScheduleChanged($this->class, $weekly, ['weekday' => 1] + $weekly, '2027-02-08', ['2027-02-02', '2027-02-09']),
            'timetable, class not started' => new ScheduleChanged($this->class, null, $weekly, '2027-01-12'),
            'open spot, leader' => new SpotOpened($first, 'leader'),
            'open spot, follower' => new SpotOpened($first, 'follower'),
            'helping out, leader' => new CoveringForSchool($first, 'leader'),
            'helping out, follower' => new CoveringForSchool($first, 'follower'),
            'spot freed by the school' => new SpotFreed($first),
            'spot lost to another class at that hour' => new SpotFreed($first, busy: true),
            'moved to another class' => new MovedToClass($this->enrolment('leader'), $this->class),
            'moved to another class, both roles' => new MovedToClass($this->enrolment('both'), $this->class),
            'place from the waiting list' => new PlaceGiven($this->enrolment('follower')),
            'spot lost to a pause' => new SpotsOnPause($this->ids(1)),
            'spots lost to a pause, two' => new SpotsOnPause($this->ids(2)),
            'renewal, term to come' => new RenewalReminder($this->term, 'We miss you.'),
            'renewal, term started' => new RenewalReminder(Term::query()->create(
                ['name' => 'Autumn 2026', 'starts_on' => '2026-10-01', 'ends_on' => '2027-01-10', 'period' => 'monthly'],
            ), null),
        ];
    }

    /** @return array<string, Mailable> */
    private function teachers(): array
    {
        $first = $this->session('2027-01-12');
        $leos = $this->session('2027-01-19');
        $leos->update(['own_teacher_name' => 'Leo']);

        return [
            'teaches one date' => (new TeacherForDate($first, true, 'Leo has a fever.'))->opening('teacher/sessions/'.$first->id),
            'does not teach one date' => (new TeacherForDate($leos, false))->opening('teacher'),
            'teaches a weekly class, about to change' => new TeacherForClass($this->classOfToms(), true),
            'does not teach a weekly class any more' => new TeacherForClass($this->class, false),
            'class cancelled, teacher, no note' => (new SessionCancelled($first, null, forTeacher: true))->opening('teacher'),
            'class back on, teacher, no note' => (new ClassesBackOn([$first->id], forTeacher: true))->opening('teacher'),
            'holiday, many days, teacher' => (new HolidayClosed('Long break', '2027-01-12', '2027-06-08', $this->ids(22), forTeacher: true))->opening('teacher'),
        ];
    }

    /** @return array<string, Mailable> */
    private function partners(): array
    {
        $first = $this->session('2027-01-12');
        // Today at 13:00: the last moment to give notice has gone by.
        $soon = ClassSession::query()->create([
            'dance_class_id' => $this->class->id, 'term_id' => $this->term->id, 'date' => '2027-01-04', 'starts_at' => '2027-01-04 12:00:00', 'ends_at' => '2027-01-04 13:00:00',
        ]);

        return [
            'partner away, in time' => new PartnerNews('absent', 'Bea', $this->class, $first),
            'partner away, late' => new PartnerNews('absent', 'Bea', $this->class, $soon),
            'partner back' => new PartnerNews('back', 'Bea', $this->class, $first),
            'partner away, several dates' => new PartnerNews('away', 'Bea', $this->class, dates: ['2027-01-12', '2027-01-19', '2027-02-02']),
            'partner paused' => new PartnerNews('paused', 'Bea', $this->class, awayFrom: '2027-02-01', awayUntil: '2027-02-28'),
            'partner paused, no end' => new PartnerNews('paused', 'Bea', $this->class, awayFrom: '2027-02-01'),
            'partner there after all' => new PartnerNews('unpaused', 'Bea', $this->class, $first),
            'partner there after all, away again later' => new PartnerNews('unpaused', 'Bea', $this->class, $first, awayFrom: '2027-02-01', awayUntil: '2027-02-28'),
            'partner there after all, away again with no end' => new PartnerNews('unpaused', 'Bea', $this->class, $first, awayFrom: '2027-02-01'),
            'partner asks' => new PartnerNews('asked', 'Bea', $this->class, term: 'Winter 2027'),
            'partner does not ask any more' => new PartnerNews('withdrawn', 'Bea', $this->class, term: 'Winter 2027'),
            'partner says no' => new PartnerNews('declined', 'Bea', $this->class, term: 'Winter 2027'),
            'partner left the class' => new PartnerNews('left', 'Bea', $this->class, term: 'Winter 2027'),
            'partner turned down by the school' => new PartnerNews('rejected', 'Bea', $this->class, term: 'Winter 2027'),
            'partner linked' => (new PartnerNews('linked', 'Bea', $this->class, term: 'Winter 2027'))->starting($this->enrolment('follower'), $this->term->starts_on),
        ];
    }

    /** @return array<string, Mailable> */
    private function board(): array
    {
        $bea = User::factory()->create(['name' => 'Bea', 'email' => 'bea@example.com']);
        $news = function (string $news, array $about) use ($bea) {
            [$from, $to] = $news === 'interested' ? [$bea, $this->ana] : [$this->ana, $bea];
            $post = BoardPost::query()->create(['user_id' => $to->id, 'role' => 'leader', 'until' => '2027-06-30'] + $about);

            return new BoardNews($news, $post->interests()->create(['user_id' => $from->id, 'status' => $news === 'interested' ? 'pending' : 'accepted']));
        };
        $class = ['kind' => 'class', 'dance_class_id' => $this->class->id, 'term_id' => $this->term->id];
        $practice = ['kind' => 'practice', 'discipline_id' => $this->class->discipline_id, 'level_id' => $this->class->level_id];

        return [
            'board, interested in a class together' => $news('interested', $class),
            'board, interested in practising' => $news('interested', $practice),
            'board, yes to a class together' => $news('accepted', $class),
            'board, yes to practising' => $news('accepted', $practice),
        ];
    }

    /** @return array<string, Mailable> */
    private function events(): array
    {
        $social = Event::query()->create([
            'name' => 'Winter social', 'kind' => 'party', 'state' => 'published', 'tagline' => 'Live band', 'price' => '5 €',
            'room_id' => $this->class->room_id,
        ]);
        $social->dates()->createMany([
            ['starts_on' => '2027-01-02', 'starts_at' => '20:00', 'ends_at' => '23:30'], // gone by
            ['starts_on' => '2027-01-15', 'starts_at' => '20:00', 'ends_at' => '23:30'],
            ['starts_on' => '2027-01-20', 'starts_at' => '20:00'],
            ['starts_on' => '2027-01-21', 'starts_at' => '20:00', 'cancelled' => true],
            ['starts_on' => '2027-02-01', 'ends_on' => '2027-02-03'],
        ]);
        $picnic = Event::query()->create(['name' => 'Picnic', 'kind' => 'other', 'state' => 'published']);
        $picnic->dates()->create(['starts_on' => '2027-01-16']);

        $moved = Event::query()->create(['name' => 'Open-air dance', 'kind' => 'social', 'state' => 'published']);
        $moved->dates()->create(['starts_on' => '2027-01-23', 'cancelled' => true]);

        return [
            'event, new' => new EventNews($social, 'published'),
            'event, new, with little filled in' => new EventNews($picnic, 'published'),
            'event, new dates' => new EventNews($social, 'changed'),
            'event, its only date cancelled' => new EventNews($moved, 'changed'),
            'event, cancelled' => new EventNews($social, 'cancelled'),
        ];
    }

    /** @return array<string, Mailable> */
    private function managers(): array
    {
        $first = $this->session('2027-01-12');

        return [
            'teacher away' => new TeacherCannotTeach($first, 'Tom', 'I have a fever.'),
            'teacher back' => new TeacherCannotTeach($first, 'Tom', null, back: true),
            'security, database copy' => new SecurityNotice('backup_downloaded', 'Mia', 'copy.zip', '203.0.113.7'),
            'security, email account' => new SecurityNotice('mail_changed', 'Mia', 'smtp.example.com', '203.0.113.7'),
            'security, manager added' => new SecurityNotice('manager_added', 'Mia', 'Leo (leo@example.com)', '203.0.113.7'),
            'security, manager activated' => new SecurityNotice('manager_activated', 'Mia', 'Leo (leo@example.com)', '203.0.113.7'),
            'test email' => new TestEmail,
        ];
    }

    private function enrolment(string $role): Enrolment
    {
        return Enrolment::query()->create([
            'user_id' => User::factory()->create()->id, 'dance_class_id' => $this->class->id, 'term_id' => $this->term->id, 'role' => $role,
        ]);
    }

    /** At another hour from February on. It has no dates, which would mix with the other class's. */
    private function classOfToms(): DanceClass
    {
        $class = DanceClass::query()->create(['weekday' => 5] + $this->class->only(['discipline_id', 'level_id', 'room_id', 'starts_at', 'duration_minutes']));
        $class->scheduleChange()->create(['from_date' => '2027-02-01', 'weekday' => 5, 'starts_at' => '20:30', 'duration_minutes' => 60, 'room_id' => $class->room_id]);
        $class->teachers()->attach($this->tom);

        return $class;
    }

    private function session(string $date): ClassSession
    {
        return ClassSession::query()->where('date', $date)->sole();
    }

    /** @return list<int> the first dates of the class */
    private function ids(int $count): array
    {
        $ids = ClassSession::query()->where('date', '>=', '2027-01-12')->orderBy('starts_at')->limit($count)->pluck('id')->all();
        assert(count($ids) === $count);

        return $ids;
    }
}
