<?php

namespace Tests\Feature;

use App\Mail\SecurityNotice;
use App\Models\AuditEvent;
use App\Models\Setting;
use App\Models\User;
use App\Support\Security\Audit;
use Illuminate\Console\Scheduling\Event;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** The activity log in Settings > System, and the emails that go with it. */
class AuditTest extends TestCase
{
    use RefreshDatabase;

    private User $manager;

    private string $tmp;

    protected function setUp(): void
    {
        parent::setUp();
        $this->tmp = sys_get_temp_dir().'/dm-audit-'.uniqid();
        config(['dance.backup_path' => $this->tmp]);
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'en']);
        $this->manager = User::factory()->manager()->create(['name' => 'Marta', 'email' => 'marta@example.com']);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->tmp);
        parent::tearDown();
    }

    /** @return list<string> */
    private function actions(): array
    {
        return AuditEvent::query()->orderBy('id')->pluck('action')->all();
    }

    public function test_logins_and_failed_logins_of_real_accounts(): void
    {
        $this->postJson('/api/auth/login', ['email' => 'marta@example.com', 'password' => 'wrong'])->assertUnprocessable();
        $this->postJson('/api/auth/login', ['email' => 'stranger@example.com', 'password' => 'wrong'])->assertUnprocessable();
        $this->postJson('/api/auth/login', ['email' => 'marta@example.com', 'password' => 'password'])->assertOk();

        $this->assertSame(['login_failed', 'login'], $this->actions());
        $event = AuditEvent::query()->latest('id')->first();
        $this->assertSame('Marta', $event->user_name);
        $this->assertSame('127.0.0.1', $event->ip);
        $this->assertDatabaseMissing('audit_events', ['detail' => 'stranger@example.com']);
    }

    public function test_a_downloaded_copy_and_a_new_mail_account_email_every_manager(): void
    {
        Mail::fake();
        $other = User::factory()->manager()->create(['name' => 'Joan']);
        User::factory()->manager()->create(['active' => false]);
        $this->actingAs($this->manager);

        $name = $this->postJson('/api/manager/system/backups')->assertCreated()->json('name');
        $this->post('/api/manager/system/backups/'.$name.'/download', ['current_password' => 'password'])->assertOk();
        $this->putJson('/api/manager/system/mail', [
            'mail_host' => 'smtp.example.com', 'mail_port' => 587, 'mail_username' => 'a@example.com', 'mail_password' => 'b',
            'current_password' => 'password',
        ])->assertOk();

        $this->assertSame(['backup_created', 'backup_downloaded', 'mail_changed'], $this->actions());
        Mail::assertSent(SecurityNotice::class, 4);
        Mail::assertSent(SecurityNotice::class, fn (SecurityNotice $mail) => $mail->hasTo($other->email)
            && $mail->action === 'mail_changed' && $mail->by === 'Marta');
        $html = (new SecurityNotice('backup_downloaded', 'Marta', $name, '10.0.0.1'))->render();
        $this->assertStringContainsString('10.0.0.1', $html);
        $this->assertStringContainsString('A copy of the database was downloaded', $html);
    }

    public function test_the_first_email_account_is_saved_without_an_error_and_later_changes_are_told(): void
    {
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '']); // as the install wizard leaves it
        Exceptions::fake();
        $this->actingAs($this->manager);
        $account = ['mail_host' => 'smtp.example.com', 'mail_port' => 587, 'mail_username' => 'a@example.com', 'mail_password' => 'b', 'current_password' => 'password'];

        $this->putJson('/api/manager/system/mail', $account)->assertOk();
        $this->assertSame(['mail_changed'], $this->actions());
        Exceptions::assertNothingReported();

        Mail::fake();
        $this->putJson('/api/manager/system/mail', ['mail_host' => 'smtp.example.org'] + $account)->assertOk();
        Mail::assertSent(SecurityNotice::class, 1);
    }

    public function test_managers_read_the_latest_events_and_a_restore_does_not_erase_them(): void
    {
        $this->actingAs($this->manager);
        $name = $this->postJson('/api/manager/system/backups')->json('name');
        $joan = User::factory()->manager()->create(['name' => 'Joan']);
        $this->putJson("/api/manager/managers/{$joan->id}", ['active' => false])->assertOk();
        $this->postJson("/api/manager/system/backups/{$name}/restore", ['current_password' => 'password'])->assertOk();

        $this->getJson('/api/manager/system/activity')->assertOk()
            ->assertJsonPath('data.0.action', 'backup_restored')
            ->assertJsonPath('data.0.user', 'Marta')
            ->assertJsonPath('data.1.action', 'manager_deactivated')
            ->assertJsonPath('data.1.detail', "Joan ({$joan->email})")
            ->assertJsonPath('data.2.action', 'backup_created');

        $student = User::factory()->create();
        $this->actingAs($student)->getJson('/api/manager/system/activity')->assertForbidden();
    }

    public function test_keeps_a_year(): void
    {
        Audit::record('login', $this->manager);
        $this->travel(366)->days();
        Audit::record('login', $this->manager);

        $this->assertSame(1, Audit::prune());
        $this->assertSame(1, AuditEvent::query()->count());
    }

    public function test_the_last_download_of_a_copy_is_remembered_however_long_ago(): void
    {
        Audit::record('backup_downloaded', $this->manager, 'first');
        $this->travel(1)->days();
        Audit::record('backup_downloaded', $this->manager, 'last');
        $this->travel(2)->years();

        $this->assertSame(1, Audit::prune());
        $this->assertSame('last', AuditEvent::query()->sole()->detail);
    }

    public function test_the_log_is_cleaned_once_a_day_while_people_use_the_app(): void
    {
        $old = fn () => AuditEvent::query()->create(['action' => 'login', 'created_at' => now()->subDays(366)]);
        $old();
        $this->actingAs($this->manager)->getJson('/api/session')->assertOk();
        $this->assertSame(0, AuditEvent::query()->count());

        // Not again until tomorrow.
        $old();
        $this->getJson('/api/session')->assertOk();
        $this->assertSame(1, AuditEvent::query()->count());
        $this->travel(1)->days();
        $this->getJson('/api/session')->assertOk();
        $this->assertSame(0, AuditEvent::query()->count());
    }

    public function test_the_scheduled_task_cleans_it_whatever_minute_it_runs_at(): void
    {
        $this->travelTo('2027-03-14 09:07:00');
        AuditEvent::query()->create(['action' => 'login', 'created_at' => now()->subDays(366)]);
        $clean = collect(app(Schedule::class)->events())->firstOrFail(fn (Event $e) => $e->description === 'audit:prune');

        $this->assertTrue($clean->isDue(app()));
        $clean->run(app());
        $this->assertSame(0, AuditEvent::query()->count());
    }

    public function test_the_other_managers_hear_of_a_manager_added_or_let_back_in(): void
    {
        Mail::fake();
        $other = User::factory()->manager()->create(['name' => 'Joan']);
        $this->actingAs($this->manager);

        $id = $this->postJson('/api/manager/managers', ['name' => 'Eve', 'email' => 'eve@example.com', 'current_password' => 'password'])->assertCreated()->json('data.id');
        Mail::assertSent(SecurityNotice::class, 2);
        Mail::assertSent(SecurityNotice::class, fn (SecurityNotice $m) => $m->hasTo($other->email) && $m->action === 'manager_added'
            && str_contains($m->render(), 'Eve (eve@example.com)') && str_contains($m->render(), 'A manager was added to the school'));

        $this->putJson("/api/manager/managers/{$id}", ['active' => false])->assertOk();
        Mail::assertSent(SecurityNotice::class, 2);
        $this->putJson("/api/manager/managers/{$id}", ['active' => true])->assertOk();
        Mail::assertSent(SecurityNotice::class, 4);
        // Whoever it is about is not told about themselves.
        Mail::assertNotSent(SecurityNotice::class, fn (SecurityNotice $m) => $m->hasTo('eve@example.com'));
    }
}
