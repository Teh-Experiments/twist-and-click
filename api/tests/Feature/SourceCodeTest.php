<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\MakesSchool;
use Tests\TestCase;

/** The "Source code" link of the login page and Settings > System. */
class SourceCodeTest extends TestCase
{
    use MakesSchool, RefreshDatabase;

    private const OURS = 'https://example.com/twist-and-click';

    protected function setUp(): void
    {
        parent::setUp();
        $this->makeSchool(['school_name' => 'Swing BCN', 'locale' => 'es']);
    }

    public function test_no_link_until_there_is_an_address(): void
    {
        config(['dance.source_url' => null]);

        $this->getJson('/api/session')->assertJsonPath('school.source_url', null);
        $this->actingAs(User::factory()->manager()->create())->getJson('/api/manager/system')
            ->assertJsonPath('source', ['url' => null, 'own' => null]);
    }

    public function test_everyone_gets_the_address_that_comes_with_the_version(): void
    {
        config(['dance.source_url' => self::OURS]);

        // Without logging in: the login page shows it.
        $this->getJson('/api/session')->assertJsonPath('school.source_url', self::OURS);
    }

    public function test_a_school_that_changed_the_code_sets_its_own_and_can_go_back(): void
    {
        config(['dance.source_url' => self::OURS]);
        $own = 'https://example.org/our-school/app';
        $this->actingAs(User::factory()->manager()->create());

        $this->putJson('/api/manager/system/source', ['source_url' => $own])
            ->assertOk()->assertExactJson(['url' => $own, 'own' => $own]);
        $this->getJson('/api/session')->assertJsonPath('school.source_url', $own);
        $this->getJson('/api/manager/system')->assertJsonPath('source', ['url' => $own, 'own' => $own]);
        $this->getJson('/api/manager/settings')->assertOk()->assertJsonMissingPath('source_url');

        $this->putJson('/api/manager/system/source', ['source_url' => ''])
            ->assertOk()->assertExactJson(['url' => self::OURS, 'own' => null]);
        $this->getJson('/api/session')->assertJsonPath('school.source_url', self::OURS);
    }

    public function test_only_web_addresses_and_only_from_a_manager(): void
    {
        $this->actingAs(User::factory()->manager()->create());
        foreach (['javascript:alert(1)', 'example.org/app', 'ftp://example.org/app', 'https://example.org/'.str_repeat('a', 255)] as $wrong) {
            $this->putJson('/api/manager/system/source', ['source_url' => $wrong])->assertJsonValidationErrors('source_url');
        }

        $this->actingAs(User::factory()->create())
            ->putJson('/api/manager/system/source', ['source_url' => self::OURS])->assertForbidden();
        $this->assertNull(Setting::current()->source_url);
    }
}
