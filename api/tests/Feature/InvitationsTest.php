<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\Invitation;
use Illuminate\Support\Facades\Notification;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\SmallSchoolTestCase;

/** The email that lets someone choose their password: who gets it, and what is said when it can't leave. */
class InvitationsTest extends SmallSchoolTestCase
{
    /** @return array<string, array{string, string}> */
    public static function people(): array
    {
        return ['manager' => ['manager', 'managers'], 'teacher' => ['teacher', 'teachers'], 'student' => ['student', 'students']];
    }

    #[DataProvider('people')]
    public function test_someone_inactive_is_not_invited(string $role, string $path): void
    {
        $person = User::factory()->create(['role' => $role, 'active' => false]);
        $this->actingAs($this->manager)->postJson("/api/manager/$path/$person->id/invite")
            ->assertUnprocessable()->assertJsonPath('message', __('students.inactive'));
    }

    #[DataProvider('people')]
    public function test_an_invitation_that_could_not_be_sent_says_so(string $role, string $path): void
    {
        $person = User::factory()->create(['role' => $role, 'remember_token' => null]);
        // Nothing listens there: refused at once.
        config(['mail.default' => 'smtp', 'mail.mailers.smtp.host' => '127.0.0.1', 'mail.mailers.smtp.port' => 1]);
        $this->actingAs($this->manager)->postJson("/api/manager/$path/$person->id/invite")->assertStatus(503);
        // They are still listed as not invited, with the button to try again.
        $listed = collect($this->getJson("/api/manager/$path")->assertOk()->json('data'))->firstWhere('id', $person->id);
        $this->assertTrue($listed['never_invited']);
        $this->assertFalse($listed['invitation_pending']);
    }

    public function test_invitations_go_out_a_few_at_a_time(): void
    {
        Notification::fake();
        $students = User::factory()->count(3)->create();
        $inactive = User::factory()->inactive()->create();

        $this->actingAs($this->manager)->postJson('/api/manager/students/invitations', ['ids' => [...$students->pluck('id'), $inactive->id, $this->manager->id]])
            ->assertOk()
            ->assertJson(['sent' => 3]);
        Notification::assertSentTo($students, Invitation::class);
        Notification::assertNotSentTo([$inactive, $this->manager], Invitation::class);

        $this->postJson('/api/manager/students/invitations', ['ids' => range(1, 21)])->assertJsonValidationErrors('ids');
    }
}
