<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Demo\DemoSchool;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class SetupProgressTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        $this->manager = User::factory()->manager()->create();
        config(['mail.default' => 'log']);
    }

    private function steps(): array
    {
        return $this->actingAs($this->manager)->getJson('/api/manager/dashboard')->assertOk()->json('setup');
    }

    public function test_a_new_school_has_no_step_done(): void
    {
        $this->assertSame([
            'disciplines' => false,
            'rooms' => false,
            'term' => false,
            'classes' => false,
            'email' => false,
            'contact' => false,
            'scheduled_task' => false,
            'students' => false,
            'invitations' => false,
            'example_removed' => null,
        ], $this->steps());
    }

    public function test_the_example_school_ticks_the_school_steps_but_not_students(): void
    {
        app(DemoSchool::class)->build();

        $setup = $this->steps();
        $this->assertTrue($setup['disciplines']);
        $this->assertTrue($setup['rooms']);
        $this->assertTrue($setup['term']);
        $this->assertTrue($setup['classes']);
        // Its students are examples, so they do not count.
        $this->assertFalse($setup['students']);
        $this->assertFalse($setup['example_removed']);

        app(DemoSchool::class)->remove();
        $this->assertNull($this->steps()['example_removed']);
    }

    public function test_students_invitations_email_and_scheduled_task(): void
    {
        // As added by a manager: no password of their own yet.
        $student = User::factory()->create(['remember_token' => null]);
        $this->assertTrue($this->steps()['students']);
        $this->assertFalse($this->steps()['invitations']);

        $student->forceFill(['invited_at' => now()])->save();
        $this->assertTrue($this->steps()['invitations']);
        // One who has their password does not stand for those nobody has invited.
        $student->forceFill(['invited_at' => null, 'remember_token' => 'x'])->save();
        $other = User::factory()->create(['remember_token' => null]);
        $this->assertFalse($this->steps()['invitations']);
        $other->update(['active' => false]);
        $this->assertTrue($this->steps()['invitations']);
        $student->forceFill(['invited_at' => now(), 'remember_token' => null])->save();

        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => 'mail.example.org']);
        Cache::forever(SpotAlerts::CRON_SEEN, now()->getTimestamp());
        // An account nobody has tried may have a wrong password.
        $this->assertFalse($this->steps()['email']);
        Setting::current()->update(['mail_tested_at' => now()]);
        $setup = $this->steps();
        $this->assertTrue($setup['email']);
        $this->assertTrue($setup['scheduled_task']);
    }
}
