<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\TestCase;

/** Errors Laravel answers itself, in the language of the screen. */
class ErrorTextsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => false]);
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'es']);
        Route::middleware('web')->get('/api/broken', fn () => throw new RuntimeException('A secret detail'));
        Route::middleware(['web', 'throttle:1,1,once'])->get('/once', fn () => response('ok'));
        Route::middleware('web')->get('/api/mail-down', fn () => abort(503, __('passwords.mail_failed')));
    }

    public function test_a_failure_on_the_server_says_so_in_every_language(): void
    {
        foreach (['es' => 'Algo ha fallado', 'en' => 'Something went wrong', 'fr' => 'Un problème', 'de' => 'Auf dem Server'] as $lang => $start) {
            $message = $this->getJson('/api/broken', ['Accept-Language' => $lang])->assertStatus(500)->json('message');
            $this->assertStringStartsWith($start, $message);
        }
    }

    public function test_developers_still_see_the_error_itself(): void
    {
        config(['app.debug' => true]);

        $this->getJson('/api/broken')->assertStatus(500)->assertJsonPath('message', 'A secret detail');
    }

    public function test_too_many_tries_keep_their_waiting_time(): void
    {
        $this->getJson('/once')->assertOk();

        $this->getJson('/once', ['Accept-Language' => 'fr'])->assertStatus(429)
            ->assertHeader('Retry-After')
            ->assertJsonPath('message', 'Trop de tentatives en peu de temps. Attendez une minute, puis réessayez.');
    }

    public function test_an_ended_session_and_something_deleted(): void
    {
        $this->getJson('/api/manager/students/999', ['Accept-Language' => 'de'])->assertUnauthorized()
            ->assertJsonPath('message', 'Deine Sitzung ist beendet. Logge dich erneut ein.');

        $this->actingAs(User::factory()->manager()->create())
            ->getJson('/api/manager/students/999', ['Accept-Language' => 'es'])->assertNotFound()
            ->assertJsonPath('message', 'Esto ya no está aquí.');
        // An address no route knows never reaches SetLocale.
        $this->getJson('/api/nowhere', ['Accept-Language' => 'de'])->assertNotFound()
            ->assertJsonPath('message', 'Das gibt es hier nicht mehr.');
    }

    public function test_the_apps_own_messages_stay(): void
    {
        $this->getJson('/api/mail-down', ['Accept-Language' => 'es'])->assertStatus(503)
            ->assertJsonPath('message', trans('passwords.mail_failed', [], 'es'));
    }

    public function test_a_school_field_is_named_in_the_language_of_the_screen(): void
    {
        $school = ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'es'];

        $this->actingAs(User::factory()->manager()->create())
            ->putJson('/api/manager/settings', $school + ['contact_phone' => str_repeat('1', 300)], ['Accept-Language' => 'es'])
            ->assertJsonValidationErrors(['contact_phone' => 'teléfono de la escuela']);
    }
}
