<?php

namespace Tests\Feature;

use App\Models\Holiday;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** What no form of the app sends, but a script can: it gets a message, never an error page. */
class OddInputTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en']);
        $this->actingAs(User::factory()->manager()->create());
    }

    public function test_nul_bytes_are_taken_out(): void
    {
        $days = ['starts_on' => '2027-05-01', 'ends_on' => "2027-05-02\0"];
        $this->postJson('/api/manager/holidays', ['name' => "Lab\0our Day"] + $days)->assertCreated();
        $this->assertSame('Labour Day', Holiday::query()->sole()->name);

        $this->postJson('/api/manager/holidays', ['name' => 'x', 'ends_on' => "2027-05-02\0x"] + $days)
            ->assertJsonValidationErrors('ends_on');
        $this->getJson('/api/manager/holidays/preview?starts_on=2027-05-01&ends_on=2027-05-02%00')->assertOk();
    }

    public function test_a_list_where_a_text_goes_is_refused(): void
    {
        $this->putJson('/api/manager/settings', ['skin' => ['escenario']])->assertJsonValidationErrors('skin');
        $list = ['current_password' => ['password']];
        $this->putJson('/api/profile', $list + ['name' => 'Marta', 'email' => 'new@example.com'])
            ->assertJsonValidationErrors('current_password');
        $this->putJson('/api/profile/password', $list + ['password' => 'x', 'password_confirmation' => 'x'])
            ->assertJsonValidationErrors('current_password');
        $this->postJson('/api/profile/two-factor', $list)->assertJsonValidationErrors('current_password');
        $this->postJson('/api/manager/managers', $list + ['name' => 'Eva', 'email' => 'eva@example.com'])
            ->assertJsonValidationErrors('current_password');
    }

    public function test_a_holiday_lasts_a_year_at_most(): void
    {
        $wrong = ['name' => 'Summer', 'starts_on' => '2027-08-01', 'ends_on' => '2062-08-31'];
        $this->postJson('/api/manager/holidays', $wrong)
            ->assertJsonValidationErrors(['ends_on' => 'A holiday can last a year at most. Check the year of the last day.']);
        $this->getJson('/api/manager/holidays/preview?starts_on=2027-08-01&ends_on=2062-08-31')->assertJsonValidationErrors('ends_on');
        $this->postJson('/api/manager/holidays', ['ends_on' => '2028-07-31'] + $wrong)->assertCreated();
    }
}
