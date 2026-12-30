<?php

namespace Tests\Feature;

use Illuminate\Routing\Route;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Route as Routes;
use Tests\TestCase;

/** A new route is closed to whom it should be, without its test having to try each role. */
class WhoMayOpenRoutesTest extends TestCase
{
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

    public function test_each_part_of_the_api_is_only_for_its_role(): void
    {
        foreach (['manager', 'teacher', 'student'] as $role) {
            $routes = $this->routes()->filter(fn (Route $route) => str_starts_with($route->uri(), "api/$role/"));
            $this->assertNotEmpty($routes);
            foreach ($routes as $name => $route) {
                $this->assertContains("role:$role", $route->gatherMiddleware(), $name);
            }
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
