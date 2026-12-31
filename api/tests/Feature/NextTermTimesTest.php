<?php

namespace Tests\Feature;

use App\Models\RenewalAnswer;
use App\Models\Room;
use App\Models\Term;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Collection;
use Tests\Support\SmallSchoolTestCase;

/**
 * Lindy hop, on Tuesdays in the big room, moves to Fridays at 21:00 in the
 * small one a week before Spring starts: whatever is about Spring says so
 * already, and puts it after Balboa, which is on Thursdays.
 */
class NextTermTimesTest extends SmallSchoolTestCase
{
    private const WINTER = '2 19:00 Big';

    private const SPRING = '5 21:00 Small';

    private Term $spring;

    protected function setUp(): void
    {
        parent::setUp();
        $this->spring = $this->makeTerm('Spring', '2027-03-01', '2027-04-30');
        app(SessionScheduler::class)->syncAll();
        $this->actingAs($this->manager)->putJson("/api/manager/classes/{$this->lindy->id}", [
            'weekday' => 5, 'starts_at' => '21:00', 'room_id' => Room::query()->create(['name' => 'Small'])->id, 'from' => '2027-02-22',
        ] + $this->lindy->only(['discipline_id', 'level_id', 'duration_minutes']))->assertOk();
    }

    /** @param  array<string, mixed>  $class  as an answer gives it */
    private static function says(array $class): string
    {
        return "{$class['weekday']} {$class['starts_at']} {$class['room']['name']}";
    }

    /** @return Collection<string, string> what a list of classes with their term says of Lindy hop, by term */
    private function ofLindy(array $rows): Collection
    {
        return collect($rows)->where('class.id', $this->lindy->id)->mapWithKeys(fn (array $r) => [$r['term']['name'] => self::says($r['class'])]);
    }

    public function test_a_students_classes(): void
    {
        foreach ([$this->term, $this->spring] as $term) {
            $this->enrol($this->ana, 'follower', $this->lindy, $term);
            $this->enrol($this->ana, 'follower', $this->balboa, $term);
        }
        $order = [$this->lindy->id, $this->balboa->id, $this->balboa->id, $this->lindy->id];

        $list = $this->actingAs($this->ana)->getJson('/api/student/classes')->assertOk()->json('data');
        $this->assertSame($order, array_column(array_column($list, 'class'), 'id'));
        $this->assertSame(['Winter' => self::WINTER, 'Spring' => self::SPRING], $this->ofLindy($list)->all());

        $mine = collect($this->getJson('/api/student/classes/overview')->assertOk()->json('current'));
        $this->assertSame($order, $mine->pluck('enrolment.class.id')->all());
        // Said beside the term that starts before the change, not beside the one that shows it.
        $this->assertSame(['2027-02-22', null], $mine->where('enrolment.class.id', $this->lindy->id)->pluck('change.from_date')->all());
        $url = "/api/student/classes/{$this->lindy->id}?term_id=";
        $this->getJson($url.$this->term->id)->assertJsonPath('change.weekday', 5);
        $this->getJson($url.$this->spring->id)->assertJsonPath('change', null)->assertJsonPath('enrolment.class.weekday', 5);
    }

    public function test_what_a_manager_sets_for_the_term(): void
    {
        foreach (["terms/{$this->spring->id}/prices" => 'classes', "class-limits?term_id={$this->spring->id}" => 'data'] as $url => $key) {
            $rows = $this->getJson("/api/manager/{$url}")->assertOk()->json($key);
            $this->assertSame(self::SPRING, self::says(collect($rows)->firstWhere('class.id', $this->lindy->id)['class']), $url);
        }
    }

    public function test_who_looks_for_a_partner(): void
    {
        $choices = $this->actingAs($this->ana)->getJson('/api/student/board/options')->assertOk()->json('classes');
        $this->assertSame(['Winter' => self::WINTER, 'Spring' => self::SPRING], $this->ofLindy($choices)->all());
        $this->assertSame([$this->balboa->id, $this->lindy->id], collect($choices)->where('term.name', 'Spring')->pluck('class.id')->values()->all());

        $about = ['dance_class_id' => $this->lindy->id, 'term_id' => $this->spring->id];
        $post = $this->postJson('/api/student/board', $about + ['kind' => 'class', 'role' => 'follower'])->assertCreated()->json('data');
        $this->assertSame(self::SPRING, self::says($post['class']));

        $this->enrol($this->ana, 'follower', $this->lindy, $this->spring);
        $asked = $this->postJson('/api/student/partner-requests', $about + ['email' => $this->ben->email])->assertCreated()->json('data');
        $this->assertSame(self::SPRING, self::says($asked['class']));
        $this->actingAs($this->ben)->putJson("/api/student/partner-requests/{$asked['id']}", ['accept' => true])->assertOk();
        $waiting = $this->actingAs($this->manager)->getJson('/api/manager/partner-requests')->assertOk()->json('data.0');
        $this->assertSame(self::SPRING, self::says($waiting['class']));
    }

    public function test_the_places_for_those_who_wait(): void
    {
        Room::query()->update(['capacity' => 2]);
        // No place left this term, in either class.
        foreach ([$this->lindy, $this->balboa] as $class) {
            $this->enrol($this->ben, 'leader', $class);
            $this->enrol($this->ana, 'follower', $class);
            $this->postJson("/api/manager/classes/{$class->id}/waitlist", ['user_id' => $this->eva->id, 'role' => 'follower'])->assertCreated();
        }
        // Ana's place is free in the next one.
        RenewalAnswer::query()->create(['term_id' => $this->term->id, 'user_id' => $this->ana->id, 'going_on' => false]);
        $rows = $this->getJson('/api/manager/dashboard')->assertOk()->json('attention.waitlist');
        $this->assertSame(['Spring 4 19:00', 'Spring 5 21:00'], array_map(fn (array $r) => "{$r['term']['name']} {$r['weekday']} {$r['starts_at']}", $rows));
    }
}
