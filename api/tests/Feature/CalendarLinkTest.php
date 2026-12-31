<?php

namespace Tests\Feature;

use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\Setting;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Tests\Support\SmallSchoolTestCase;

/** The address that shows a student's classes in the calendar of their phone. Ana dances Lindy hop on Tuesdays at 19:00 in Madrid (18:00 UTC). */
class CalendarLinkTest extends SmallSchoolTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Setting::current()->update(['school_name' => 'Swing; Lab']);
        $this->enrol($this->ana, 'follower');
    }

    public function test_the_calendar_link_serves_the_students_classes(): void
    {
        Absence::query()->create(['user_id' => $this->ana->id, 'class_session_id' => $this->sessionOn('2027-01-12')->id, 'noticed_at' => now()]);
        $this->sessionOn('2027-01-19')->update(['status' => SessionStatus::Cancelled]);

        $url = $this->actingAs($this->ana)->getJson('/api/student/calendar-link')->assertOk()->json('url');
        $this->assertSame($url, $this->getJson('/api/student/calendar-link')->json('url'), 'The same link every time.');
        $path = parse_url($url, PHP_URL_PATH);

        $this->app['auth']->forgetGuards();
        $ics = $this->get($path)->assertOk()->assertHeader('Content-Type', 'text/calendar; charset=utf-8')->getContent();
        $this->assertStringContainsString("BEGIN:VCALENDAR\r\n", $ics);
        $this->assertSame(8, substr_count($ics, 'BEGIN:VEVENT'));
        $this->assertStringContainsString('DTSTART:20270105T180000Z', $ics);
        // The absence shows only as tentative: a leaked link does not tell when she skipped.
        $this->assertStringNotContainsString('absence', $ics);
        $this->assertSame(1, substr_count($ics, 'STATUS:TENTATIVE'));
        $this->assertSame(hash('sha256', basename($path, '.ics')), $this->ana->fresh()->getRawOriginal('calendar_token'), 'Only its hash is looked up.');
        $this->assertStringContainsString("SUMMARY:Cancelled: Lindy hop Beginners\r\n", $ics);
        $this->assertSame(1, substr_count($ics, 'STATUS:CANCELLED'));
        $this->assertStringContainsString('X-WR-CALNAME:Swing\; Lab', $ics);
    }

    public function test_resetting_the_link_stops_the_old_one(): void
    {
        $old = parse_url($this->actingAs($this->ana)->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $new = parse_url($this->postJson('/api/student/calendar-link/reset')->json('url'), PHP_URL_PATH);
        $this->assertNotSame($old, $new);

        $this->get($old)->assertNotFound();
        $this->get($new)->assertOk();
        $this->get('/api/calendar/short.ics')->assertNotFound();

        $this->ana->update(['active' => false]);
        $this->get($new)->assertNotFound();
        $this->ana->update(['active' => true]);
        $this->get($new)->assertNotFound();
    }

    public function test_a_password_reset_stops_the_link(): void
    {
        $url = parse_url($this->actingAs($this->ana)->getJson('/api/student/calendar-link')->json('url'), PHP_URL_PATH);
        $token = Password::createToken($this->ana);
        $this->postJson('/api/auth/reset-password', [
            'token' => $token, 'email' => $this->ana->email, 'password' => 'New-password-1', 'password_confirmation' => 'New-password-1',
        ])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->get($url)->assertNotFound();
    }

    public function test_a_calendar_link_stops_working_with_its_account(): void
    {
        $this->ana->forceFill(['calendar_token' => hash('sha256', $token = Str::random(40))])->save();
        $this->get("/api/calendar/$token.ics")->assertOk();
        $this->ana->update(['active' => false]);
        $this->get("/api/calendar/$token.ics")->assertNotFound();
    }
}
