<?php

namespace Tests\Feature;

use App\Enums\TeacherScope;
use App\Models\Event;
use App\Models\Room;
use App\Models\User;
use Tests\Support\SmallSchoolTestCase;

/**
 * Two managers with the same page open: what one saves stays when the other
 * saves a page opened before, as only what was changed there is sent.
 */
class OldPagesTest extends SmallSchoolTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->actingAs($this->manager);
    }

    public function test_a_student_keeps_the_phone_added_meanwhile(): void
    {
        $this->ana->update(['phone' => '600 111 222']);
        $this->putJson("/api/manager/students/{$this->ana->id}", ['name' => 'Ana Ruiz'])->assertOk()
            ->assertJsonPath('data.name', 'Ana Ruiz')->assertJsonPath('data.phone', '600 111 222');
        $this->putJson("/api/manager/students/{$this->ana->id}", ['active' => false])->assertOk()->assertJsonPath('data.active', false);
        $this->putJson("/api/manager/students/{$this->ana->id}", ['name' => '', 'email' => null])->assertJsonValidationErrors(['name', 'email']);
        $this->assertSame(['Ana Ruiz', 'ana@example.com'], [$this->ana->refresh()->name, $this->ana->email]);
    }

    public function test_a_teacher_keeps_what_they_may_see(): void
    {
        $tom = User::factory()->teacher()->create(['name' => 'Tom', 'phone' => '600 333 444', 'teacher_scope' => TeacherScope::All]);
        $this->putJson("/api/manager/teachers/{$tom->id}", ['active' => false])->assertOk()
            ->assertJsonPath('data.active', false)->assertJsonPath('data.teacher_scope', 'all')->assertJsonPath('data.phone', '600 333 444');
        $this->putJson("/api/manager/teachers/{$tom->id}", ['teacher_scope' => null])->assertJsonValidationErrors('teacher_scope');
    }

    public function test_a_weekly_class_keeps_its_length_and_its_blocked_spots(): void
    {
        $url = "/api/manager/classes/{$this->lindy->id}";
        $this->putJson($url, ['duration_minutes' => 90, 'open_spots_blocked' => true])->assertOk();
        $this->putJson($url, ['teacher_ids' => [], 'from' => '2027-01-11'])->assertOk()
            ->assertJsonPath('data.duration_minutes', 90)->assertJsonPath('data.open_spots_blocked', true);
        $this->assertSame(90, (int) $this->sessionOn('2027-01-12')->starts_at->diffInMinutes($this->sessionOn('2027-01-12')->ends_at));

        // Checked with what the class has: ninety minutes from eleven end the next day, and the level is another discipline's.
        $this->putJson($url, ['starts_at' => '23:00'])->assertJsonValidationErrors('duration_minutes');
        $this->putJson($url, ['level_id' => $this->balboa->level_id])->assertJsonValidationErrors('level_id');
        $this->postJson('/api/manager/classes', ['weekday' => 2])->assertJsonValidationErrors(['discipline_id', 'level_id', 'room_id', 'starts_at', 'duration_minutes']);
    }

    public function test_so_do_rooms_disciplines_and_terms(): void
    {
        $room = Room::query()->create(['name' => 'Attic', 'capacity' => 12]);
        $this->putJson("/api/manager/rooms/{$room->id}", ['name' => 'Loft'])->assertOk()->assertJsonPath('capacity', 12);
        $this->putJson("/api/manager/disciplines/{$this->lindy->discipline_id}", ['colour' => '#aa0000'])->assertOk()
            ->assertJsonPath('name', 'Lindy hop')->assertJsonPath('partnered', true);
        $url = "/api/manager/terms/{$this->term->id}";
        $this->putJson($url, ['name' => 'January'])->assertOk()->assertJsonPath('ends_on', '2027-02-28');
        $this->putJson($url, ['ends_on' => '2027-03-01'])->assertOk()->assertJsonPath('name', 'January')->assertJsonPath('starts_on', '2027-01-04');
        // Checked with the date the term has.
        $this->putJson($url, ['ends_on' => '2027-01-01'])->assertJsonValidationErrors('ends_on');
        $this->putJson($url, ['starts_on' => null])->assertJsonValidationErrors('starts_on');
    }

    public function test_a_date_of_an_event_cancelled_meanwhile_stays_cancelled(): void
    {
        $event = Event::query()->create(['name' => 'Social', 'kind' => 'social', 'state' => 'published', 'venue' => 'Teatro']);
        $event->dates()->create(['starts_on' => '2027-02-10', 'cancelled' => true]);
        $this->putJson("/api/manager/events/{$event->id}", ['price' => '5 €', 'notify' => true])->assertOk()
            ->assertJsonPath('data.price', '5 €')->assertJsonPath('data.venue', 'Teatro')
            ->assertJsonPath('data.dates.0.cancelled', true)->assertJsonPath('emailed', 0);
        $this->putJson("/api/manager/events/{$event->id}", ['dates' => []])->assertOk()->assertJsonPath('data.dates', []);
        $this->postJson('/api/manager/events', ['state' => 'draft'])->assertJsonValidationErrors(['name', 'kind', 'dates']);
    }

    public function test_the_menu_saves_only_the_language(): void
    {
        $this->putJson('/api/profile', ['locale' => 'fr'])->assertOk()->assertJsonPath('user.locale', 'fr')->assertJsonPath('user.name', $this->manager->name);
        $this->putJson('/api/profile', ['name' => '', 'email' => ''])->assertJsonValidationErrors(['name', 'email']);
    }
}
