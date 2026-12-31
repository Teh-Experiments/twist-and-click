<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Support\Security\Totp;
use App\Support\Security\TwoFactor;
use App\Support\System\DatabaseStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The school can ask two-step login of its managers, who hold everyone's
 * data. Ana has it on and asks it of the others; Joan has not turned it on.
 */
class TwoFactorForManagersTest extends TestCase
{
    use RefreshDatabase;

    private User $ana;

    private User $joan;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create(['school_name' => 'Swing BCN', 'timezone' => 'Europe/Madrid', 'locale' => 'en']);
        $this->ana = User::factory()->manager()->create(['name' => 'Ana']);
        $this->joan = User::factory()->manager()->create(['name' => 'Joan']);
        $this->turnOn($this->ana);
    }

    private function turnOn(User $user): void
    {
        $twoFactor = app(TwoFactor::class);
        $secret = $twoFactor->start($user)['secret'];
        $this->assertNotNull($twoFactor->confirm($user, (new Totp)->at($secret, intdiv(now()->getTimestamp(), 30))));
    }

    public function test_only_a_manager_who_has_it_on_can_ask_it_of_the_others(): void
    {
        $this->actingAs($this->joan)->putJson('/api/manager/settings', ['two_factor_managers' => true])
            ->assertJsonValidationErrors(['two_factor_managers' => __('privacy.two_step_first')]);
        $this->assertFalse(Setting::current()->refresh()->two_factor_managers);

        $this->actingAs($this->ana)->putJson('/api/manager/settings', ['two_factor_managers' => true])
            ->assertOk()->assertJsonPath('two_factor_managers', true);
        // Turning it off again needs nothing.
        $this->actingAs($this->joan)->getJson('/api/session')->assertJsonPath('user.two_factor_required', true);
    }

    public function test_a_manager_without_it_only_reaches_their_profile_until_it_is_on(): void
    {
        Setting::current()->update(['two_factor_managers' => true]);
        $this->actingAs($this->joan);

        foreach (['/api/manager/students', '/api/manager/settings', '/api/manager/system/backups', '/api/manager/system', '/api/recaps', '/api/events'] as $closed) {
            $this->getJson($closed)->assertForbidden()->assertJsonPath('message', __('privacy.two_step_required'));
        }
        $this->putJson('/api/manager/settings', ['two_factor_managers' => false])->assertForbidden();

        // The way in: their own profile, where it is turned on.
        $secret = $this->postJson('/api/profile/two-factor', ['current_password' => 'password'])->assertOk()->json('data.secret');
        $this->postJson('/api/profile/two-factor/confirm', ['code' => (new Totp)->at($secret, intdiv(now()->getTimestamp(), 30))])
            ->assertOk()->assertJsonPath('user.two_factor_required', false);
        $this->getJson('/api/manager/students')->assertOk();
    }

    public function test_it_cannot_be_turned_off_while_the_school_asks_for_it(): void
    {
        Setting::current()->update(['two_factor_managers' => true]);

        $this->actingAs($this->ana)->deleteJson('/api/profile/two-factor', ['current_password' => 'password'])
            ->assertStatus(422)->assertJsonPath('message', __('privacy.two_step_kept'));
        $this->assertTrue(TwoFactor::enabled($this->ana->refresh()));

        Setting::current()->update(['two_factor_managers' => false]);
        $this->deleteJson('/api/profile/two-factor', ['current_password' => 'password'])->assertNoContent();
    }

    public function test_students_and_teachers_are_not_asked(): void
    {
        Setting::current()->update(['two_factor_managers' => true]);

        $this->actingAs(User::factory()->create())->getJson('/api/session')->assertJsonPath('user.two_factor_required', false);
        $this->getJson('/api/student/spots')->assertOk();
        $this->actingAs(User::factory()->teacher()->create())->getJson('/api/session')->assertJsonPath('user.two_factor_required', false);
    }

    public function test_a_waiting_update_can_still_be_run_by_a_manager_without_it(): void
    {
        Setting::current()->update(['two_factor_managers' => true]);
        $this->partialMock(DatabaseStatus::class, fn ($status) => $status->shouldReceive('updateRequired')->andReturnTrue());

        // Otherwise a school whose only manager has not turned it on yet could not update.
        $this->actingAs($this->joan)->getJson('/api/manager/system/backups')->assertOk();
    }
}
