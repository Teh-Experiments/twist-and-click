<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Routing\Route;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Route as Routes;
use Tests\TestCase;

/** A new route is closed to whom it should be, without its test having to try each role. */
class WhoMayOpenRoutesTest extends TestCase
{
    use RefreshDatabase;

    /** What someone who isn't logged in can open. Anything else needs "auth". */
    private const OPEN = [
        'GET api/session', 'GET api/school/logo', 'GET api/school/manifest', 'GET api/skins/{id}/{file}', 'GET api/calendar/{token}.ics',
        'GET api/install/status', 'POST api/install/code', 'POST api/install/database', 'POST api/install',
        'POST api/auth/login', 'POST api/auth/forgot-password', 'POST api/auth/reset-password', 'POST api/auth/demo', 'POST api/auth/two-factor',
    ];

    /** What a manager who still has to turn on two-step login can open. */
    private const BEFORE_TWO_STEP = [
        'POST api/auth/logout', 'PUT api/profile', 'PUT api/profile/password',
        'POST api/profile/two-factor', 'POST api/profile/two-factor/confirm', 'DELETE api/profile/two-factor',
    ];

    /** For managers and teachers, at an address that isn't under either. */
    private const FOR_TEACHERS_TOO = [
        'POST api/sessions/{session}/recap', 'PUT api/sessions/{session}/note', 'PUT api/recaps/{recap}/pieces',
        'POST api/recaps/{recap}/finish', 'DELETE api/recaps/{recap}',
    ];

    public function test_each_part_of_the_api_is_only_for_its_role(): void
    {
        foreach (['manager', 'teacher', 'student'] as $role) {
            $routes = $this->routes()->filter(fn (Route $route) => str_starts_with($route->uri(), "api/$role/"));
            $this->assertNotEmpty($routes);
            foreach ($routes as $name => $route) {
                $this->assertContains("role:$role", $route->gatherMiddleware(), $name);
            }
        }
        foreach (self::FOR_TEACHERS_TOO as $name) {
            $this->assertContains('role:manager,teacher', $this->routes()[$name]->gatherMiddleware(), $name);
        }
    }

    /** Refused before anything is looked for, so no record is needed. */
    public function test_each_route_refuses_the_other_roles(): void
    {
        $this->withoutMiddleware([ThrottleRequests::class]);
        $people = ['manager' => User::factory()->manager()->create(), 'teacher' => User::factory()->teacher()->create(), 'student' => User::factory()->create()];
        foreach ($this->routes() as $name => $route) {
            $for = in_array($name, self::FOR_TEACHERS_TOO, true) ? ['manager', 'teacher'] : [explode('/', $route->uri())[1]];
            if (! isset($people[$for[0]])) {
                continue;
            }
            foreach (Arr::except($people, $for) as $role => $person) {
                $answer = $this->actingAs($person)->json($route->methods()[0], preg_replace('/\{\w+\}/', '1', $route->uri()));
                $this->assertSame(403, $answer->status(), "$name for a $role");
            }
        }
    }

    public function test_someone_of_another_role_does_not_learn_whose_id_it_is(): void
    {
        $student = User::factory()->create();
        $teacher = User::factory()->teacher()->create();
        foreach ([$student->id, $teacher->id, 9999] as $id) {
            $this->actingAs($student)->getJson("/api/manager/students/$id")->assertForbidden();
        }
    }

    public function test_everything_else_needs_a_login_and_two_step_where_the_school_asks_for_it(): void
    {
        foreach ($this->routes() as $name => $route) {
            $closed = $route->gatherMiddleware();
            $this->assertSame(! in_array($name, self::OPEN, true), in_array('auth', $closed, true), $name);
            $this->assertSame(! in_array($name, [...self::OPEN, ...self::BEFORE_TWO_STEP], true), in_array('two-step', $closed, true), $name);
        }
    }

    /** @return Collection<string, Route> */
    private function routes(): Collection
    {
        return collect(Routes::getRoutes()->getRoutes())
            ->filter(fn (Route $route) => str_starts_with($route->uri(), 'api/'))
            ->keyBy(fn (Route $route) => $route->methods()[0].' '.$route->uri());
    }
}
