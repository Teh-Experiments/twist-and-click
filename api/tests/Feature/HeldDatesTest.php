<?php

namespace Tests\Feature;

use App\Enums\TeacherScope;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Level;
use App\Models\User;
use App\Support\Privacy\ErasePerson;
use Carbon\CarbonImmutable;
use Tests\Support\SmallSchoolTestCase;

/**
 * A weekly class that changes level, style or teachers changes from its next
 * date on: what was held stays as it was, everywhere it is shown or counted.
 */
class HeldDatesTest extends SmallSchoolTestCase
{
    private function change(DanceClass $class, array $data): void
    {
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$class->id}", $data + ['confirm' => true])->assertOk();
    }

    /** @return array{level_id: int, discipline_id: int} */
    private function level(string $discipline, string $level, int $position): array
    {
        $of = Discipline::query()->firstOrCreate(['name' => $discipline], ['partnered' => true]);

        return ['discipline_id' => $of->id, 'level_id' => $of->levels()->firstOrCreate(['name' => $level], ['position' => $position])->id];
    }

    private function teacher(string $name): User
    {
        return User::factory()->teacher()->create(['name' => $name, 'teacher_scope' => TeacherScope::Assigned]);
    }

    /** @return array{0: string, 1: string} the class's name on a date, and who teaches it */
    private function shown(string $date): array
    {
        $class = $this->actingAs($this->manager)->getJson('/api/manager/sessions/'.$this->sessionOn($date)->id)->assertOk()->json('data.class');

        return [$class['discipline']['name'].' '.$class['level']['name'], (string) $class['teacher_name']];
    }

    public function test_a_class_that_goes_up_a_level_leaves_its_past_dates_and_levels_as_they_were(): void
    {
        $this->enrol($this->ana, 'leader');
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $this->change($this->lindy, $this->level('Lindy hop', 'Intermediate', 2));

        $this->assertSame('Lindy hop Beginners', $this->shown('2027-01-05')[0]);
        $this->assertSame('Lindy hop Beginners', $this->shown('2027-01-12')[0]);
        $this->assertSame('Lindy hop Intermediate', $this->shown('2027-01-19')[0]);

        $steps = $this->actingAs($this->ana)->getJson('/api/student/levels')->assertOk()->json('styles.0.roles.0.steps');
        $this->assertSame([
            ['Beginners', '2027-01-04', '2027-01-12', false],
            ['Intermediate', '2027-01-13', null, true],
        ], array_map(fn (array $s) => [$s['level']['name'], $s['since'], $s['until'], $s['current']], $steps));
        // Once it has been held at the new level, the same.
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $this->assertSame('2027-01-13', $this->getJson('/api/student/levels')->json('styles.0.roles.0.since'));

        // And in the term once it is over, as it was at its end.
        CarbonImmutable::setTestNow('2027-03-10 10:00:00');
        $this->change($this->lindy, $this->level('Lindy hop', 'Advanced', 3));
        $past = $this->actingAs($this->ana)->getJson('/api/student/classes/overview')->assertOk()->json('past.0.class');
        $this->assertSame('Intermediate', $past['level']['name']);
        $stats = $this->actingAs($this->manager)->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->term->id}")->assertOk();
        $this->assertSame('Intermediate', $stats->json('class.level.name'));
        $this->actingAs($this->ana)->getJson('/api/student/levels')->assertJsonPath('styles.0.roles.0.level.name', 'Intermediate');
    }

    public function test_a_wrong_style_put_right_at_once_leaves_no_trace(): void
    {
        // Two classes of the same style.
        $this->balboa->update($this->level('Lindy hop', 'Intermediate', 2));
        $this->enrol($this->ana, 'leader');
        $this->enrol($this->ana, 'leader', $this->balboa);
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $was = $this->lindy->only(['discipline_id', 'level_id']);
        $badge = fn () => collect($this->actingAs($this->ana)->getJson('/api/student/achievements')->assertOk()->json('badges'))->firstWhere('key', 'new_style');
        $before = $badge();
        $this->change($this->lindy, $this->level('Tango', 'Open', 1));

        $this->assertSame($before, $badge());
        $this->assertSame([$was['discipline_id']], array_column($this->getJson('/api/student/progress')->assertOk()->json('styles'), 'id'));
        $this->change($this->lindy, $was);
        $this->assertSame('Lindy hop Beginners', $this->shown('2027-01-12')[0]);
        $this->assertSame('Lindy hop Beginners', $this->shown('2027-01-19')[0]);
        $this->assertSame(['Lindy hop'], $this->actingAs($this->ana)->getJson('/api/student/levels')->assertOk()->collect('styles')->pluck('discipline.name')->all());
    }

    public function test_the_income_of_a_past_month_stays_with_the_style_it_had(): void
    {
        $this->enrol($this->ana, 'leader');
        $this->term->prices()->create(['price_unit' => 'month', 'price' => 30]);
        $this->term->update(['price_unit' => 'month']);
        CarbonImmutable::setTestNow('2027-02-01 10:00:00');
        $tango = $this->level('Tango', 'Open', 1);
        $this->change($this->lindy, $tango);

        $income = $this->actingAs($this->manager)->getJson('/api/manager/stats/income?year=2027')->assertOk();
        $this->assertSame([$this->lindy->discipline_id], array_column($income->json('months.0.disciplines'), 'id'));
        $this->assertSame([$tango['discipline_id']], array_column($income->json('months.1.disciplines'), 'id'));
        $this->assertEquals($income->json('totals.enrolled'), array_sum(array_column($income->json('disciplines'), 'enrolled')));
    }

    public function test_a_class_that_stops_being_danced_in_couples_keeps_the_roles_of_its_past_dates(): void
    {
        $this->enrol($this->ana, 'leader');
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $solo = Discipline::query()->where('name', 'Solo jazz')->firstOrFail();
        $this->change($this->lindy, ['discipline_id' => $solo->id, 'level_id' => $solo->levels()->firstOrFail()->id]);
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');

        $rows = $this->actingAs($this->manager)->getJson("/api/manager/stats/classes/{$this->lindy->id}?term_id={$this->term->id}")->assertOk()->json('sessions');
        $this->assertSame([1, 1, null], array_column($rows, 'leaders'));
        $class = collect($this->getJson("/api/manager/stats?term_id={$this->term->id}")->assertOk()->json('classes'))->first(fn (array $r) => $r['class']['id'] === $this->lindy->id);
        $this->assertEquals(1, $class['balance']['avg_leaders']);
        $this->assertSame(2, $class['balance']['unbalanced_sessions']);
    }

    public function test_a_new_teacher_gets_the_dates_to_come_and_the_one_before_keeps_the_rest(): void
    {
        [$lucia, $marta, $zoe] = [$this->teacher('Lucía'), $this->teacher('Marta'), $this->teacher('Zoe')];
        $this->change($this->lindy, ['teacher_ids' => [$lucia->id]]);
        CarbonImmutable::setTestNow('2027-01-18 10:00:00');
        // Nobody had it before: she is who taught it. And one date was somebody else's.
        $this->assertSame('Lucía', $this->shown('2027-01-05')[1]);
        $this->sessionOn('2027-01-12')->ownTeachers()->attach($zoe);
        $this->change($this->lindy, ['teacher_ids' => [$marta->id]]);

        $this->assertSame(['Lucía', 'Zoe', 'Marta'], [$this->shown('2027-01-05')[1], $this->shown('2027-01-12')[1], $this->shown('2027-01-19')[1]]);
        $this->assertNull($this->getJson('/api/manager/sessions/'.$this->sessionOn('2027-01-05')->id)->json('data.own_teachers'));
        $sees = fn (User $teacher) => array_column($this->actingAs($teacher)->getJson('/api/teacher/sessions?from=2027-01-04&to=2027-01-24')->assertOk()->json('data'), 'date');
        $this->assertSame([['2027-01-05'], ['2027-01-12'], ['2027-01-19']], [$sees($lucia), $sees($zoe), $sees($marta)]);
        $this->actingAs($lucia)->getJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-05')->id)->assertOk();
        $this->actingAs($marta)->getJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-05')->id)->assertNotFound();
        $this->assertSame(['2027-01-05'], ClassSession::query()->taughtBy($lucia)->get()->map(fn (ClassSession $s) => $s->date->toDateString())->all());

        // Her data deleted: the dates stay hers, without her name.
        $marta->update(['active' => false]);
        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        app(ErasePerson::class)->erase($marta);
        $this->change($this->lindy, ['teacher_ids' => [$zoe->id]]);
        $this->assertSame(['Deleted person', 'Zoe'], [$this->shown('2027-01-19')[1], $this->shown('2027-01-26')[1]]);
    }

    public function test_a_level_or_style_with_dates_held_is_not_deleted(): void
    {
        $old = $this->lindy->level_id;
        $this->change($this->lindy, $this->level('Tango', 'Open', 1));
        $this->actingAs($this->manager)->deleteJson("/api/manager/levels/{$old}")->assertUnprocessable()
            ->assertJsonPath('message', 'Classes were already held at this level, so it can\'t be deleted.');
        $this->deleteJson('/api/manager/disciplines/'.Level::query()->findOrFail($old)->discipline_id)->assertUnprocessable();
    }

    public function test_a_teacher_without_an_account_keeps_the_dates_too(): void
    {
        $this->lindy->update(['teacher_name' => 'Lucy']);
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $this->change($this->lindy, ['teacher_name' => 'Mark']);
        $this->assertSame(['Lucy', 'Mark'], [$this->shown('2027-01-12')[1], $this->shown('2027-01-19')[1]]);

        CarbonImmutable::setTestNow('2027-01-20 10:00:00');
        $marta = $this->teacher('Marta');
        $this->change($this->lindy, ['teacher_name' => null, 'teacher_ids' => [$marta->id]]);
        $this->assertSame(['Lucy', 'Mark', 'Marta'], [$this->shown('2027-01-12')[1], $this->shown('2027-01-19')[1], $this->shown('2027-01-26')[1]]);
        $this->actingAs($marta)->getJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-19')->id)->assertNotFound();
    }

    public function test_an_account_with_the_name_the_class_had_is_the_same_person(): void
    {
        $this->lindy->update(['teacher_name' => 'Lucy']);
        CarbonImmutable::setTestNow('2027-01-14 10:00:00');
        $lucy = $this->teacher('Lucy Smith');
        $this->change($this->lindy, ['teacher_ids' => [$lucy->id]]);
        $this->assertSame('Lucy Smith', $this->shown('2027-01-05')[1]);
        $this->actingAs($lucy)->getJson('/api/teacher/sessions/'.$this->sessionOn('2027-01-05')->id)->assertOk();
    }

    public function test_the_students_list_has_the_style_they_danced_in_the_term_before(): void
    {
        $this->enrol($this->ana, 'leader');
        $spring = $this->term->replicate()->fill(['name' => 'Spring', 'starts_on' => '2027-03-01', 'ends_on' => '2027-05-30']);
        $spring->save();
        CarbonImmutable::setTestNow('2027-03-02 10:00:00');
        $old = $this->lindy->discipline_id;
        $tango = $this->level('Tango', 'Open', 1);
        $this->change($this->lindy, $tango);

        $ana = fn (string $query) => collect($this->actingAs($this->manager)->getJson('/api/manager/students'.$query)->assertOk()->json('data'))->firstWhere('name', 'Ana');
        $this->assertSame([$old], $ana('')['previous_discipline_ids']);
        $this->assertSame([['discipline_id' => $old, 'role' => 'leader']], $ana('')['roles']);
        $this->assertSame([['discipline_id' => $old, 'name' => 'Beginners']], $ana("?term_id={$this->term->id}")['class_levels']);
        $this->enrol($this->ana, 'follower', $this->lindy, $spring);
        $this->assertSame([$tango['discipline_id']], $ana('')['discipline_ids']);
    }
}
