<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\SmallSchoolTestCase;

/** Which addresses are taken for good, wherever one is typed. */
class EmailAddressesTest extends SmallSchoolTestCase
{
    /** @return array<string, array{string, string, array<string, string>}> */
    public static function whoeverHasAnEmail(): array
    {
        return [
            'a new student' => ['post', '/api/manager/students', []],
            'a new teacher' => ['post', '/api/manager/teachers', ['teacher_scope' => 'all']],
            'a new manager' => ['post', '/api/manager/managers', ['current_password' => 'password']],
            'their own' => ['put', '/api/profile', ['current_password' => 'password']],
        ];
    }

    /** @param  array<string, string>  $more */
    #[DataProvider('whoeverHasAnEmail')]
    public function test_an_email_needs_a_whole_domain(string $method, string $url, array $more): void
    {
        Notification::fake();
        Mail::fake();
        $this->actingAs($this->manager);
        foreach (['ana@gmailcom', 'ana@gmail.', 'ana@b', 'ana@gmail.c'] as $email) {
            $this->json($method, $url, ['name' => 'Ana', 'email' => $email] + $more)
                ->assertUnprocessable()->assertJsonValidationErrors(['email']);
        }
        $this->assertTrue($this->json($method, $url, ['name' => 'Ana', 'email' => 'ana@mail.example.co.uk'] + $more)->isSuccessful());
    }

    public function test_someone_saved_with_half_a_domain_can_still_be_changed(): void
    {
        $student = User::factory()->create(['email' => 'ana@gmailcom']);
        $this->actingAs($this->manager)
            ->putJson("/api/manager/students/{$student->id}", ['name' => 'Ana', 'email' => 'Ana@gmailcom', 'active' => false])->assertOk();
        $this->putJson("/api/manager/students/{$student->id}", ['name' => 'Ana', 'email' => 'ana@hotmailcom'])
            ->assertJsonValidationErrors(['email']);
    }
}
