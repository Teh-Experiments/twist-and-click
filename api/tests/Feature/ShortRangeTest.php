<?php

namespace Tests\Feature;

use App\Rules\ShortRange;
use Illuminate\Support\Facades\Validator;
use Tests\TestCase;

/** The end of a range of dates, not too long after its start. */
class ShortRangeTest extends TestCase
{
    /** @return list<string> what the rule says about the end of this range */
    private function said(mixed $from, mixed $to): array
    {
        return Validator::make(['from' => $from, 'to' => $to], ['to' => [new ShortRange]])->errors()->all();
    }

    public function test_a_range_of_more_than_two_months_is_refused(): void
    {
        $this->assertSame([], $this->said('2027-01-01', '2027-03-04'));
        $this->assertSame(['Choose a range of at most two months.'], $this->said('2027-01-01', '2027-03-05'));
        $this->assertSame(['Too long'], Validator::make(
            ['starts_on' => '2027-01-01', 'ends_on' => '2027-01-09'],
            ['ends_on' => [new ShortRange('starts_on', 7, 'Too long')]],
        )->errors()->all());
    }

    /** What is not a date has its own message from the rule that asks for one: this one adds nothing, and does not break. */
    public function test_it_says_nothing_about_what_is_not_a_date(): void
    {
        $this->assertSame([], $this->said(['2027-01-01'], '2027-12-31'));
        $this->assertSame([], $this->said(null, '2027-12-31'));
        $this->assertSame([], $this->said('2027-01-01', 20271231));
        $this->assertSame([], $this->said('the first of May', '2027-12-31'));
        $this->assertSame([], $this->said('2027-01-01', '2027-13-45'));
    }
}
