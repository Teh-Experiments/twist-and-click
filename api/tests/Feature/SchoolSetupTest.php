<?php

namespace Tests\Feature;

use App\Models\Discipline;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

class SchoolSetupTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['locale' => 'es']);
        $this->actingAs(User::factory()->manager()->create());
    }

    public function test_students_cannot_use_setup_endpoints(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/api/manager/disciplines')
            ->assertForbidden();
    }

    public function test_disciplines_with_levels_in_order(): void
    {
        $id = $this->postJson('/api/manager/disciplines', ['name' => 'Lindy hop', 'partnered' => true])
            ->assertCreated()
            ->json('id');

        foreach (['Beginners', 'Intermediate', 'Advanced'] as $name) {
            $this->postJson("/api/manager/disciplines/$id/levels", ['name' => $name])->assertCreated();
        }

        $this->postJson('/api/manager/disciplines', ['name' => 'Lindy hop', 'partnered' => true])
            ->assertJsonValidationErrors('name');
        $this->postJson("/api/manager/disciplines/$id/levels", ['name' => 'Beginners'])
            ->assertJsonValidationErrors('name');

        $levels = $this->getJson('/api/manager/disciplines')->json('0.levels');
        $this->assertSame(['Beginners', 'Intermediate', 'Advanced'], array_column($levels, 'name'));

        // Move "Advanced" to the start.
        $ids = array_column($levels, 'id');
        $this->putJson("/api/manager/disciplines/$id/levels/order", ['ids' => [$ids[2], $ids[0], $ids[1]]])
            ->assertOk()
            ->assertJsonPath('0.name', 'Advanced')
            ->assertJsonPath('0.position', 1);

        // An incomplete list is refused.
        $this->putJson("/api/manager/disciplines/$id/levels/order", ['ids' => [$ids[0]]])->assertStatus(422);
    }

    public function test_individual_discipline_and_rename(): void
    {
        $id = $this->postJson('/api/manager/disciplines', ['name' => 'Solo jazz', 'partnered' => false])
            ->assertJsonPath('partnered', false)
            ->json('id');

        $this->putJson("/api/manager/disciplines/$id", ['name' => 'Solo Jazz', 'partnered' => false, 'active' => false])
            ->assertJsonPath('name', 'Solo Jazz')
            ->assertJsonPath('active', false);
    }

    public function test_a_discipline_keeps_the_colour_the_school_chose(): void
    {
        // No colour: the app picks one.
        $id = $this->postJson('/api/manager/disciplines', ['name' => 'Balboa', 'partnered' => true])
            ->assertJsonPath('colour', null)
            ->json('id');

        $this->putJson("/api/manager/disciplines/$id", ['name' => 'Balboa', 'partnered' => true, 'colour' => '#0F766E'])
            ->assertOk()
            ->assertJsonPath('colour', '#0f766e');
        $this->getJson('/api/manager/disciplines')->assertJsonPath('0.colour', '#0f766e');

        // Leaving it out keeps it; null goes back to automatic.
        $this->putJson("/api/manager/disciplines/$id", ['name' => 'Balboa', 'partnered' => true])
            ->assertJsonPath('colour', '#0f766e');
        $this->putJson("/api/manager/disciplines/$id", ['name' => 'Balboa', 'partnered' => true, 'colour' => null])
            ->assertJsonPath('colour', null);

        foreach (['red', '#12345', '#1234567', '#gg0000', 'oklch(0.5 0.1 20)'] as $bad) {
            $this->putJson("/api/manager/disciplines/$id", ['name' => 'Balboa', 'partnered' => true, 'colour' => $bad])
                ->assertStatus(422)
                ->assertJsonValidationErrors('colour');
        }
    }

    public function test_classes_carry_their_discipline_colour(): void
    {
        $discipline = Discipline::query()->create(['name' => 'Balboa', 'partnered' => true, 'colour' => '#aa3300']);
        $level = $discipline->levels()->create(['name' => 'Beginners', 'position' => 1]);
        $room = $this->postJson('/api/manager/rooms', ['name' => 'Room 1', 'capacity' => 30])->json();

        $this->postJson('/api/manager/classes', [
            'discipline_id' => $discipline->id, 'level_id' => $level->id, 'room_id' => $room['id'],
            'weekday' => 1, 'starts_at' => '19:00', 'duration_minutes' => 60,
        ])->assertCreated();

        $this->getJson('/api/manager/classes')->assertJsonPath('data.0.discipline.colour', '#aa3300');
    }

    public function test_a_level_is_renamed_but_not_to_the_name_of_another_of_its_discipline(): void
    {
        $lindy = Discipline::query()->create(['name' => 'Lindy hop']);
        $one = $lindy->levels()->create(['name' => 'Beginners', 'position' => 1]);
        $lindy->levels()->create(['name' => 'Advanced', 'position' => 2]);
        Discipline::query()->create(['name' => 'Balboa'])->levels()->create(['name' => 'Improvers', 'position' => 1]);

        $this->putJson("/api/manager/levels/{$one->id}", ['name' => 'Advanced'])->assertUnprocessable()->assertJsonValidationErrors('name');
        // Its own name again, or one another discipline has, is fine.
        $this->putJson("/api/manager/levels/{$one->id}", ['name' => 'Beginners'])->assertOk();
        $this->putJson("/api/manager/levels/{$one->id}", ['name' => 'Improvers'])->assertOk()->assertJsonPath('name', 'Improvers');
        $this->assertSame(['Improvers', 'Advanced'], $lindy->levels()->orderBy('position')->pluck('name')->all());
    }

    public function test_disciplines_levels_and_rooms_in_use_cannot_be_deleted(): void
    {
        $discipline = Discipline::query()->create(['name' => 'Balboa', 'partnered' => true]);
        $level = $discipline->levels()->create(['name' => 'Beginners', 'position' => 1]);
        $room = $this->postJson('/api/manager/rooms', ['name' => 'Room 1', 'capacity' => 30])->json();

        $this->postJson('/api/manager/classes', [
            'discipline_id' => $discipline->id, 'level_id' => $level->id, 'room_id' => $room['id'],
            'weekday' => 1, 'starts_at' => '19:00', 'duration_minutes' => 60,
        ])->assertCreated();

        $this->deleteJson("/api/manager/disciplines/{$discipline->id}")->assertStatus(422);
        $this->deleteJson("/api/manager/levels/{$level->id}")->assertStatus(422);
        $this->deleteJson("/api/manager/rooms/{$room['id']}")->assertStatus(422);
    }

    public function test_unused_items_can_be_deleted(): void
    {
        $discipline = Discipline::query()->create(['name' => 'Shag', 'partnered' => true]);
        $level = $discipline->levels()->create(['name' => 'Beginners', 'position' => 1]);

        $this->deleteJson("/api/manager/levels/{$level->id}")->assertNoContent();
        $this->deleteJson("/api/manager/disciplines/{$discipline->id}")->assertNoContent();
    }

    public function test_settings_can_be_updated(): void
    {
        $this->putJson('/api/manager/settings', ['school_name' => 'Tango BA', 'timezone' => 'America/Argentina/Buenos_Aires', 'locale' => 'es'])
            ->assertOk()
            ->assertJsonPath('school_name', 'Tango BA');

        $this->getJson('/api/session')->assertJsonPath('school.name', 'Tango BA');
    }
}
