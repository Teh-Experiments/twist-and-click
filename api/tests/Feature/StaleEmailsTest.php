<?php

namespace Tests\Feature;

use App\Mail\ClassesBackOn;
use App\Mail\HolidayClosed;
use App\Mail\SessionCancelled;
use App\Models\OutboxMessage;
use App\Support\Mail\Outbox;
use Illuminate\Mail\Mailable;
use Illuminate\Support\Facades\Mail;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\SmallSchoolTestCase;

/** Emails about something that went before they left: nobody gets them, and they don't end up as failed in Settings. */
class StaleEmailsTest extends SmallSchoolTestCase
{
    /** @return array<string, array{0: string, 1: class-string}> */
    public static function emails(): array
    {
        return ['cancelled' => ['cancelled', SessionCancelled::class], 'back on' => ['back', ClassesBackOn::class], 'holiday' => ['holiday', HolidayClosed::class]];
    }

    private function email(string $which): Mailable
    {
        $session = $this->sessionOn('2027-01-19');
        $session->update(['status' => $which === 'back' ? 'scheduled' : 'cancelled']);

        return match ($which) {
            'cancelled' => new SessionCancelled($session, null),
            'back' => new ClassesBackOn([$session->id]),
            default => new HolidayClosed('Fair', '2027-01-19', '2027-01-19', [$session->id]),
        };
    }

    /** @param  class-string  $class */
    #[DataProvider('emails')]
    public function test_an_email_about_a_date_that_was_deleted_never_leaves(string $which, string $class): void
    {
        Mail::fake();
        $outbox = app(Outbox::class);
        $outbox->add($this->ana, $this->email($which), 'test');
        $outbox->send();
        Mail::assertSent($class, 1);

        $row = $outbox->add($this->ana, $this->email($which), 'test');
        $this->sessionOn('2027-01-19')->delete();
        $this->assertSame(0, $outbox->send());
        Mail::assertSent($class, 1);
        $this->assertSame([OutboxMessage::EXPIRED, null, ''], [$row->refresh()->status, $row->last_error, $row->payload]);
    }

    public function test_a_class_off_again_is_not_said_to_be_back_on(): void
    {
        Mail::fake();
        app(Outbox::class)->add($this->ana, $this->email('back'), 'test');
        $this->sessionOn('2027-01-19')->update(['status' => 'cancelled', 'cancel_reason' => 'manual']);
        $this->assertSame(0, app(Outbox::class)->send());
    }

    #[TestWith(['cancelled'])]
    #[TestWith(['holiday'])]
    public function test_a_class_back_on_is_not_said_to_be_cancelled(string $which): void
    {
        Mail::fake();
        app(Outbox::class)->add($this->ana, $this->email($which), 'test');
        $this->sessionOn('2027-01-19')->update(['status' => 'scheduled']);
        $this->assertSame(0, app(Outbox::class)->send());
    }

    public function test_a_shorter_holiday_lists_only_the_dates_still_cancelled(): void
    {
        [$first, $second] = [$this->sessionOn('2027-01-19'), $this->sessionOn('2027-01-26')];
        $first->update(['status' => 'cancelled']);
        $html = (new HolidayClosed('Fair', '2027-01-19', '2027-01-26', [$first->id, $second->id]))->locale('en')->render();
        $this->assertStringContainsString('19 January', $html);
        $this->assertSame(1, substr_count($html, 'Lindy hop'));
    }
}
