<?php

namespace Tests\Feature;

use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Holiday;
use App\Models\Room;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\Enrolments;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/**
 * The figures the school setup lists show: room usage, each term's dates,
 * holidays and students, and the class dates each holiday cancels.
 */
class SetupListsTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    public function test_rooms_terms_and_holidays_carry_their_figures(): void
    {
        CarbonImmutable::setTestNow('2027-01-01 10:00:00');
        $this->makeSchool();
        $manager = User::factory()->manager()->create();
        $lindy = Discipline::query()->create(['name' => 'Lindy hop', 'partnered' => true]);
        $level = $lindy->levels()->create(['name' => 'Beginners', 'position' => 1]);
        $big = Room::query()->create(['name' => 'Big', 'capacity' => 30]);
        Room::query()->create(['name' => 'Small']);
        $january = $this->makeTerm('January', '2027-01-01', '2027-01-31');
        $class = fn (array $over) => DanceClass::query()->create($over + [
            'discipline_id' => $lindy->id, 'level_id' => $level->id, 'room_id' => $big->id,
            'weekday' => 2, 'starts_at' => '19:00', 'duration_minutes' => 60,
        ]);
        $tue = $class([]);
        $thu = $class(['weekday' => 4, 'duration_minutes' => 90]);
        $class(['weekday' => 5, 'active' => false]); // inactive: not counted
        Holiday::query()->create(['name' => 'Kings', 'starts_on' => '2027-01-05', 'ends_on' => '2027-01-07']);
        app(SessionScheduler::class)->syncAll();
        foreach (['Ana', 'Bea', 'Cris'] as $i => $name) {
            $user = User::factory()->create(['name' => $name]);
            Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $tue->id, 'term_id' => $january->id, 'role' => 'leader']);
            if ($i === 0) {
                Enrolment::query()->create(['user_id' => $user->id, 'dance_class_id' => $thu->id, 'term_id' => $january->id, 'role' => 'leader']);
            }
        }
        $this->actingAs($manager);

        // Plain list for the other screens; with ?usage=1 the figures.
        $this->getJson('/api/manager/rooms')->assertOk()->assertJsonMissingPath('0.classes_count');
        $this->getJson('/api/manager/rooms?usage=1')->assertOk()
            ->assertJsonPath('0.name', 'Big')
            ->assertJsonPath('0.classes_count', 2)
            ->assertJsonPath('0.weekly_minutes', 150)
            ->assertJsonPath('0.busiest.class.id', $tue->id)
            ->assertJsonPath('0.busiest.enrolled', 3)
            ->assertJsonPath('1.classes_count', 0)
            ->assertJsonPath('1.busiest', null);

        // January has 4 Tuesdays and 4 Thursdays; the holiday takes Tue 5 and Thu 7. Three students.
        $this->getJson('/api/manager/terms')->assertOk()
            ->assertJsonPath('0.sessions_count', 8)
            ->assertJsonPath('0.holiday_sessions_count', 2)
            ->assertJsonPath('0.students_count', 3)
            ->assertJsonPath('0.current', true);
        $this->getJson('/api/manager/holidays')->assertOk()->assertJsonPath('0.sessions_count', 2);

        // Disciplines and levels: active weekly classes and students enrolled now.
        $solo = Discipline::query()->create(['name' => 'Solo jazz', 'partnered' => false]);
        $solo->levels()->create(['name' => 'Open', 'position' => 1]);
        $lindy->levels()->create(['name' => 'Advanced', 'position' => 2]);
        $this->getJson('/api/manager/disciplines')->assertOk()->assertJsonMissingPath('0.classes_count');
        $this->getJson('/api/manager/disciplines?usage=1')->assertOk()
            ->assertJsonPath('0.name', 'Lindy hop')
            ->assertJsonPath('0.classes_count', 2)
            ->assertJsonPath('0.students_count', 3)
            ->assertJsonPath('0.levels.0.classes_count', 2)
            ->assertJsonPath('0.levels.0.students_count', 3)
            ->assertJsonPath('0.levels.1.name', 'Advanced')
            ->assertJsonPath('0.levels.1.students_count', 0)
            ->assertJsonPath('1.classes_count', 0)
            ->assertJsonPath('1.students_count', 0);

        // The enrolments overview carries each class's room capacity.
        $this->getJson("/api/manager/terms/{$january->id}/enrolments")->assertOk()
            ->assertJsonPath('classes.0.capacity', 30)
            ->assertJsonPath('classes.0.counts.total', 3);
    }

    public function test_what_was_saved_a_moment_ago_by_someone_else_is_a_normal_refusal(): void
    {
        $this->makeSchool();
        // After this request looked, and before it saved.
        Room::creating(fn (Room $room) => $room->name === 'New' ? DB::table('rooms')->insert(['name' => 'New']) : null);
        $this->actingAs(User::factory()->manager()->create())->postJson('/api/manager/rooms', ['name' => 'New', 'capacity' => 10])
            ->assertUnprocessable()->assertJsonPath('message', 'This is already there: someone may have just added it. Reload the page.');
    }
}
