<?php

namespace Tests;

use App\Models\Setting;
use App\Support\Mail\DnsRecords;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Http;
use Tests\Support\ApiDescription;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Setting::forget();
        // Not in every test: it saves a copy of the database (see DailyUpkeepTest).
        config(['dance.daily_upkeep' => false]);

        // No test talks to the outside world: anything not faked fails loudly.
        Http::preventStrayRequests();
        $this->mock(DnsRecords::class)->shouldReceive('txt')->andReturnNull()->byDefault();
    }

    /** Every answer in every test is also compared with openapi.json. */
    protected function createTestResponse($response, $request)
    {
        $difference = ApiDescription::difference($request, $response);
        $this->assertNull($difference, (string) $difference);

        return parent::createTestResponse($response, $request);
    }
}
