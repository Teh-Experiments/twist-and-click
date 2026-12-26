<?php

namespace Tests\Feature;

use App\Models\Event;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoMode;
use App\Support\Demo\DemoSchool;
use Illuminate\Support\Facades\Mail;
use Tests\Support\DemoTestCase;

/** What visitors of the public demo can and cannot do. */
class DemoModeTest extends DemoTestCase
{
    /** One transparent dot. */
    private const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

    public function test_try_as_buttons_log_in_without_a_password(): void
    {
        $this->visit('ana', 'GET', '/api/session')->assertJsonPath('demo', true)->assertJsonPath('user', null)
            ->assertJsonPath('school.name', 'Swingeando');

        $this->tryAs('ana', 'student')->assertOk()->assertJsonPath('user.email', DemoMode::STUDENT_EMAIL);
        $this->visit('ana', 'POST', '/api/auth/logout')->assertNoContent();

        // They deactivated the demo student: the button still works.
        User::query()->where('email', DemoMode::STUDENT_EMAIL)->update(['active' => false]);
        $this->tryAs('ana', 'student')->assertOk();

        $this->tryAs('ana', 'manager')->assertOk()->assertJsonPath('user.role', 'manager');
        $this->tryAs('ana', 'teacher')->assertOk()->assertJsonPath('user.role', 'teacher');
        $this->visit('ana', 'GET', '/api/teacher/sessions?from=2027-01-01&to=2027-01-07')->assertOk();
        // The demo teacher has classes to look at, and the example school can be told apart.
        $this->assertSame(3, User::query()->where('email', DemoMode::TEACHER_EMAIL)->sole()->taughtClasses()->count());
        $this->assertTrue(app(DemoSchool::class)->isLoaded());
        $this->tryAs('ana', 'admin')->assertUnprocessable();
    }

    public function test_nobody_is_added_and_nothing_closed_opens(): void
    {
        $this->tryAs('ana', 'manager');
        $people = User::query()->count();
        $manager = User::query()->where('email', DemoMode::MANAGER_EMAIL)->sole();
        $new = ['name' => 'X', 'email' => 'x@example.com'];

        foreach ([
            // New people.
            ['POST', '/api/manager/students', $new],
            ['POST', '/api/manager/students/import', ['rows' => [$new]]],
            ['POST', '/api/manager/students/import/check', ['rows' => [$new]]],
            ['POST', '/api/manager/teachers', $new + ['teacher_scope' => 'all']],
            ['POST', '/api/manager/managers', $new],
            ['PUT', '/api/manager/managers/'.$manager->id, $new + ['active' => false]],
            // Uploads.
            ['POST', '/api/manager/skins', []],
            ['POST', '/api/manager/sessions/1/recap', ['size' => 1000]],
            ['PUT', '/api/manager/recaps/1/pieces', []],
            // Email and the server.
            ['PUT', '/api/manager/system/mail', ['mail_host' => 'smtp.example.com', 'mail_port' => 587]],
            ['POST', '/api/manager/system/test-email', []],
            ['DELETE', '/api/manager/system/demo-data', []],
            ['POST', '/api/manager/system/backups', []],
            ['PUT', '/api/manager/system/https', ['enabled' => true]],
            ['PUT', '/api/manager/system/source', ['source_url' => 'https://example.com']],
            ['GET', '/api/manager/system/health', []],
            ['GET', '/api/manager/system/diagnostics', []],
            ['POST', '/api/manager/system/update', []],
            // Passwords.
            ['PUT', '/api/profile/password', ['current_password' => 'x', 'password' => 'Another-1!', 'password_confirmation' => 'Another-1!']],
        ] as [$method, $url, $data]) {
            $url = str_replace(['manager/sessions/1/recap', 'manager/recaps'], ['sessions/1/recap', 'recaps'], $url);
            $answer = $this->visit('ana', $method, $url, $data);
            $this->assertSame(403, $answer->status(), "$method $url");
            $answer->assertJsonPath('message', __('system.demo_locked'))->assertJsonPath('demo_locked', true);
        }
        $this->assertSame($people, User::query()->count());
    }

    public function test_the_login_form_is_closed_where_there_is_no_copy_yet(): void
    {
        foreach ([
            '/api/auth/login' => ['email' => DemoMode::MANAGER_EMAIL, 'password' => 'nope'],
            '/api/auth/forgot-password' => ['email' => DemoMode::MANAGER_EMAIL],
            '/api/auth/reset-password' => [],
            '/api/auth/two-factor' => ['code' => '123456'],
        ] as $url => $data) {
            $this->visit('ana', 'POST', $url, $data)->assertForbidden()->assertJsonPath('demo_locked', true);
        }
    }

    public function test_visitors_change_their_school_but_put_no_pictures_in_it(): void
    {
        $this->tryAs('ana', 'manager');

        $this->visit('ana', 'PUT', '/api/manager/settings', [
            'school_name' => 'La mía', 'timezone' => 'Europe/Madrid', 'locale' => 'es', 'accent_color' => '#123456',
            'contact_phone' => '666', 'logo' => self::PNG,
        ])->assertOk()->assertJsonPath('school_name', 'La mía')->assertJsonPath('contact_phone', '666')->assertJsonPath('logo_url', null);
        $this->assertNull(Setting::current()->logo);

        $event = ['name' => 'Social', 'kind' => 'social', 'state' => 'published', 'link_url' => 'https://example.com', 'poster' => self::PNG, 'dates' => [['starts_on' => '2027-02-01']]];
        $id = $this->visit('ana', 'POST', '/api/manager/events', $event)->assertCreated()
            ->assertJsonPath('data.link.url', 'https://example.com')->assertJsonPath('data.poster_url', null)->json('data.id');
        $this->visit('ana', 'PUT', "/api/manager/events/$id", $event)->assertOk()->assertJsonPath('data.poster_url', null);
        $this->assertTrue(Event::query()->whereKey($id)->exists());

        $this->visit('ana', 'GET', '/api/manager/system')->assertOk()->assertJsonPath('php', null)->assertJsonPath('database.version', null);
    }

    public function test_the_demo_accounts_keep_their_address(): void
    {
        $this->tryAs('ana', 'manager');
        $student = User::query()->where('email', DemoMode::STUDENT_EMAIL)->sole();
        $teacher = User::query()->where('email', DemoMode::TEACHER_EMAIL)->sole();

        $this->visit('ana', 'PUT', '/api/profile', ['name' => 'Visitor', 'email' => 'visitor@example.com', 'locale' => 'en'])->assertOk();
        $this->visit('ana', 'PUT', "/api/manager/students/{$student->id}", ['name' => 'Luke', 'email' => 'gone@example.com'])->assertOk();
        $this->visit('ana', 'PUT', "/api/manager/teachers/{$teacher->id}", ['name' => 'Tess', 'email' => 'gone2@example.com', 'teacher_scope' => 'all'])->assertOk();

        $this->assertSame('Visitor', User::query()->where('email', DemoMode::MANAGER_EMAIL)->sole()->name);
        $this->assertSame(['Luke', DemoMode::STUDENT_EMAIL], [$student->fresh()->name, $student->fresh()->email]);
        $this->assertSame(['Tess', DemoMode::TEACHER_EMAIL], [$teacher->fresh()->name, $teacher->fresh()->email]);
    }

    public function test_no_email_leaves(): void
    {
        config(['mail.default' => 'smtp']);

        // They go nowhere, not even to the log.
        Mail::mailer();
        $this->assertSame('array', config('mail.default'));
    }

    public function test_changes_are_limited_per_minute_for_each_visitor(): void
    {
        $this->tryAs('ana', 'manager');
        $this->tryAs('ben', 'manager');

        for ($i = 0; $i < 30; $i++) {
            $this->visit('ana', 'POST', '/api/manager/rooms', ['name' => "Room {$i}"])->assertCreated();
        }
        $this->visit('ana', 'POST', '/api/manager/rooms', ['name' => 'One too many'])->assertTooManyRequests();
        $this->visit('ana', 'GET', '/api/manager/rooms')->assertOk();
        // The same account from the same address, in another copy.
        $this->visit('ben', 'POST', '/api/manager/rooms', ['name' => 'Mine'])->assertCreated();
    }
}
