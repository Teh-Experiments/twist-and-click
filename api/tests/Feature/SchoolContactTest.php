<?php

namespace Tests\Feature;

use Tests\Support\SmallSchoolTestCase;

/** How to reach the school: set by a manager, shown to everyone who is logged in. */
class SchoolContactTest extends SmallSchoolTestCase
{
    /** @param  array<string, mixed>  $data */
    private function save(array $data)
    {
        return $this->actingAs($this->manager)->putJson('/api/manager/settings', $data + ['school_name' => 'Swing', 'timezone' => 'Europe/Madrid', 'locale' => 'en']);
    }

    public function test_students_see_it_and_the_login_page_does_not(): void
    {
        $this->getJson('/api/session')->assertOk()->assertJsonPath('school.contact', null);
        $this->save(['contact_phone' => '+34 600 123 456', 'contact_email' => 'hello@swing.example'])->assertOk()
            ->assertJsonPath('contact_phone', '+34 600 123 456');
        $this->actingAs($this->ana)->getJson('/api/session')->assertJsonPath('school.contact', ['phone' => '+34 600 123 456', 'email' => 'hello@swing.example']);
        $this->assertTrue($this->actingAs($this->manager)->getJson('/api/manager/dashboard')->json('setup.contact'));

        auth()->guard('web')->logout();
        $this->getJson('/api/session')->assertJsonPath('school.contact', null);
    }

    public function test_one_is_enough_and_both_are_checked(): void
    {
        $this->save(['contact_phone' => null, 'contact_email' => 'hello@swing.example'])->assertOk();
        $this->actingAs($this->ana)->getJson('/api/session')->assertJsonPath('school.contact', ['phone' => null, 'email' => 'hello@swing.example']);
        $this->save(['contact_phone' => 'call me', 'contact_email' => 'nope'])->assertJsonValidationErrors(['contact_phone', 'contact_email']);
    }
}
