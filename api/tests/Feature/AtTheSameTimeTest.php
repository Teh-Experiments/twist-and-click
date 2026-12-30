<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\Notice;
use App\Models\Room;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Support\Attendance\Absences;
use App\Support\Attendance\OpenSpots;
use App\Support\Attendance\Recoveries;
use App\Support\Enrolment\Enrolments;
use App\Support\Enrolment\RoleChanges;
use App\Support\Partners\Couples;
use App\Support\Partners\PartnerRequests;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Tests\Support\SomeoneElseFirst;

/**
 * Two people, or two quick taps, changing the same thing at once: the second
 * one waits, looks again and is refused, or saves over what the first left.
 */
class AtTheSameTimeTest extends CouplesTestCase
{
    use SomeoneElseFirst;

    /** @return array<string, mixed> a class as the form sends it */
    private function weekly(DanceClass $class, array $changes = []): array
    {
        return $changes + $class->only(['discipline_id', 'level_id', 'room_id', 'weekday', 'starts_at', 'duration_minutes']);
    }

    public function test_the_last_recovery_is_used_once(): void
    {
        $this->enrol($this->ana, 'leader');
        app(Absences::class)->report($this->ana, $this->sessionOn('2027-01-12'));
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $this->someoneElseFirst('users', fn () => app(Recoveries::class)->use($this->ana, '2027-01-14', null, $this->manager));

        $this->actingAs($this->manager)->postJson("/api/manager/students/{$this->ana->id}/recoveries", ['used_on' => '2027-01-14'])
            ->assertUnprocessable()->assertJsonPath('message', 'There are no recoveries left to use.');
    }

    public function test_two_notices_at_once_do_not_pass_the_limit(): void
    {
        Setting::current()->update(['max_absences_per_term' => 1]);
        $this->enrol($this->ana, 'leader');
        $next = $this->sessionOn('2027-01-19');
        $this->someoneElseFirst('users', fn () => app(Absences::class)->report($this->ana, $next));

        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$this->sessionOn('2027-01-12')->id}/absence")
            ->assertUnprocessable()->assertJsonPath('message', 'You have used the one absence the school allows this term. Please contact the school.');
    }

    public function test_a_student_is_not_enrolled_twice(): void
    {
        $this->someoneElseFirst('users', fn () => app(Enrolments::class)->enrol($this->ana, $this->lindy, $this->term, ['role' => 'leader']));

        $this->actingAs($this->manager)->postJson('/api/manager/enrolments', [
            'user_id' => $this->ana->id, 'dance_class_id' => $this->lindy->id, 'term_id' => $this->term->id, 'role' => 'leader',
        ])->assertUnprocessable()->assertJsonPath('message', 'This student is already in this class for that term.');
    }

    public function test_a_student_is_not_linked_to_two_partners(): void
    {
        $this->enrol($this->ana, 'follower');
        $this->enrol($this->ben, 'leader');
        $this->enrol($this->eva, 'leader');
        $this->someoneElseFirst('users', fn () => app(Couples::class)->link($this->lindy, $this->term, $this->ana, $this->eva));

        $this->askToLink($this->ana, $this->ben)->assertUnprocessable()->assertJsonPath('message', 'Ana already has a partner in this class.');
    }

    public function test_a_request_already_answered_is_not_answered_again(): void
    {
        $this->enrol($this->ana, 'follower');
        $requests = app(PartnerRequests::class);
        $request = $requests->ask($this->ana, $this->lindy, $this->term, 'ben@example.com');
        $this->someoneElseFirst('users', fn () => $requests->answer($request->fresh(), $this->ben, false));

        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$request->id}", ['accept' => true])->assertNotFound();
    }

    public function test_a_student_does_not_take_two_spots_at_the_same_hour(): void
    {
        $other = DanceClass::query()->create($this->weekly($this->lindy, [
            'room_id' => Room::query()->create(['name' => 'Small'])->id, 'starts_at' => '19:30',
        ]));
        app(SessionScheduler::class)->syncClass($other);
        $this->enrol($this->ana, 'leader', $this->balboa);
        $this->enrol($this->ana, 'leader', $this->lindyOnFridays());
        foreach ([$this->lindy, $other] as $class) {
            $this->enrol($this->ben, 'follower', $class);
        }
        [$one, $two] = [$this->sessionOn('2027-01-12'), $this->sessionOn('2027-01-12', $other)];
        CarbonImmutable::setTestNow('2027-01-12 16:00:00');
        $this->someoneElseFirst('users', fn () => app(OpenSpots::class)->claim($this->ana, $two));

        $this->actingAs($this->ana)->postJson("/api/student/sessions/{$one->id}/spot")
            ->assertUnprocessable()->assertJsonPath('message', 'You have another class at that time.');
    }

    public function test_two_classes_do_not_get_the_same_room_and_hour(): void
    {
        $friday = fn () => $this->postJson('/api/manager/classes', $this->weekly($this->lindy, ['weekday' => 5]));
        $this->actingAs($this->manager);
        $this->someoneElseFirst('settings', fn () => $friday()->assertCreated());

        $friday()->assertUnprocessable()->assertJsonValidationErrors('room_id');
    }

    public function test_a_class_saved_by_two_managers_is_the_last_one_whole(): void
    {
        $small = Room::query()->create(['name' => 'Small']);
        $this->actingAs($this->manager);
        $save = fn (array $changes) => $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly($this->lindy, $changes))->assertOk();
        $this->someoneElseFirst('settings', fn () => $save(['room_id' => $small->id]));

        // The room of the first one does not stay with the length of the second.
        $save(['duration_minutes' => 90]);
        $saved = DanceClass::query()->findOrFail($this->lindy->id);
        $this->assertSame([$this->lindy->room_id, 90], [$saved->room_id, $saved->duration_minutes]);
    }

    public function test_a_role_changed_from_what_was_read_a_while_ago_starts_from_what_is_saved(): void
    {
        $read = $this->enrol($this->ana, 'leader');
        $roles = app(RoleChanges::class);
        $roles->change(Enrolment::query()->findOrFail($read->id), 'follower');

        $this->assertSame('follower', $roles->change($read, 'follower')->role->value);
        $this->assertDatabaseCount('enrolments', 2);
        $this->assertDatabaseHas('enrolments', ['id' => $read->id, 'role' => 'leader']);
    }

    /** Saved one by one, by name, the notices stopped a term being renewed at that moment, which holds the same students by id. */
    public function test_news_for_a_whole_class_holds_its_people_before_the_first_is_told(): void
    {
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ben, 'follower');
        $this->actingAs($this->manager);
        $session = $this->sessionOn('2027-01-19');
        $small = Room::query()->create(['name' => 'Small'])->id;
        $news = [
            'cancelled' => fn () => $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'cancelled']),
            'back on' => fn () => $this->patchJson("/api/manager/sessions/{$session->id}", ['status' => 'scheduled']),
            'moved' => fn () => $this->putJson("/api/manager/sessions/{$this->sessionOn('2027-01-26')->id}/times", [
                'starts_at' => '21:00', 'duration_minutes' => 60, 'room_id' => $small, 'notify' => true,
            ]),
            'a holiday' => fn () => $this->postJson('/api/manager/holidays', [
                'name' => 'Works', 'starts_on' => '2027-02-01', 'ends_on' => '2027-02-07', 'notify' => true,
            ]),
            'another hour every week' => fn () => $this->putJson("/api/manager/classes/{$this->lindy->id}", $this->weekly($this->lindy, [
                'starts_at' => '18:00', 'notify' => true,
            ])),
        ];

        foreach ($news as $what => $send) {
            [$before, $held] = [Notice::query()->count(), null];
            $this->someoneElseFirst('users', function () use (&$held) {
                $held = Notice::query()->count();
            });
            $send()->assertSuccessful();
            $this->assertSame([$before, $before + 2], [$held, Notice::query()->count()], $what);
        }
    }

    public function test_a_class_back_on_holds_its_people_before_the_first_gives_back_a_spot(): void
    {
        $other = DanceClass::query()->create($this->weekly($this->lindy, ['room_id' => Room::query()->create(['name' => 'Small'])->id]));
        app(SessionScheduler::class)->syncClass($other);
        [$mine, $theirs] = [$this->sessionOn('2027-01-19'), $this->sessionOn('2027-01-19', $other)];
        foreach (['leader' => $this->ana, 'follower' => $this->ben] as $role => $student) {
            $this->enrol($student, $role);
            SpotClaim::query()->create(['class_session_id' => $theirs->id, 'user_id' => $student->id, 'role' => $role, 'claimed_at' => now()]);
        }
        $mine->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->someoneElseFirst('users', fn () => $this->assertSame([2, 0], [SpotClaim::query()->active()->count(), Notice::query()->count()]));

        $this->actingAs($this->manager)->patchJson("/api/manager/sessions/{$mine->id}", ['status' => 'scheduled', 'notify' => false])
            ->assertOk()->assertJsonPath('spots_freed', 2);
        $this->assertSame([0, 2], [SpotClaim::query()->active()->count(), Notice::query()->count()]);
    }

    /** What waited must see what the other one saved, not the data from before its first query. */
    public function test_the_database_shows_what_was_saved_meanwhile(): void
    {
        foreach (['mysql', 'mariadb'] as $name) {
            $this->assertSame('READ COMMITTED', config("database.connections.{$name}.isolation_level"), $name);
        }
    }

    private function lindyOnFridays(): DanceClass
    {
        $class = DanceClass::query()->create($this->weekly($this->lindy, ['weekday' => 5]));
        app(SessionScheduler::class)->syncClass($class);

        return $class;
    }
}
