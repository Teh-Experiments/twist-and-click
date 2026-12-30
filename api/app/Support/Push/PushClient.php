<?php

namespace App\Support\Push;

use App\Models\PushDevice;
use Carbon\CarbonImmutable;
use GuzzleHttp\ClientInterface;
use GuzzleHttp\Pool;
use Illuminate\Support\Facades\Log;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;
use Throwable;

/** Hands notifications to the browsers' services, several at a time, and sets apart the devices that are no longer there. */
class PushClient
{
    /** The address stopped working: the person took the permission away, or uninstalled the browser or the app. */
    private const GONE = [404, 410];

    private const AT_ONCE = 20;

    /** Its options are in AppServiceProvider; the tests put an imitated service in its place. */
    public const HTTP = 'push.http';

    public function __construct(private readonly PushKeys $keys) {}

    /**
     * @param  array<array-key, array{device: PushDevice, payload: string, ttl: int}>  $notifications
     * @return array<array-key, 'sent'|'gone'|'failed'> how each one went
     */
    public function send(array $notifications): array
    {
        // 0 where no answer came.
        $answers = array_fill_keys(array_keys($notifications), 0);
        $ready = $this->requests($notifications);

        /** @var ClientInterface $http */
        $http = app(self::HTTP);
        (new Pool($http, $ready, [
            'concurrency' => self::AT_ONCE,
            'fulfilled' => function (ResponseInterface $answer, int|string $key) use (&$answers, $ready) {
                $answers[$key] = $answer->getStatusCode();
                if (self::outcome($answers[$key]) === 'failed') {
                    $this->note($ready[$key], $answers[$key].' '.mb_substr((string) $answer->getBody(), 0, 200));
                }
            },
            'rejected' => fn (mixed $why, int|string $key) => $this->note($ready[$key], $why instanceof Throwable ? $why::class : 'no answer'),
        ]))->promise()->wait();

        $how = array_map(fn (int $status) => self::outcome($status), $answers);
        $gone = array_keys($how, 'gone', true);
        PushDevice::query()->whereKey(array_map(fn (int|string $key) => $notifications[$key]['device']->id, $gone))->update(['gone_at' => CarbonImmutable::now()]);

        return $how;
    }

    /**
     * @param  array<array-key, array{device: PushDevice, payload: string, ttl: int}>  $notifications
     * @return array<array-key, RequestInterface>
     */
    private function requests(array $notifications): array
    {
        $sealed = [];
        try {
            $requests = new PushRequests($this->keys->vapid());
            foreach ($notifications as $key => $n) {
                $sealed[$key] = $requests->to($n['device'], $n['payload'], $n['ttl']);
            }
        } catch (Throwable $e) {
            // Something of this server (its keys, OpenSSL): the news still goes by email.
            report($e);
        }

        return $sealed;
    }

    /** @return 'sent'|'gone'|'failed' */
    private static function outcome(int $status): string
    {
        return match (true) {
            $status >= 200 && $status < 300 => 'sent',
            in_array($status, self::GONE, true) => 'gone',
            default => 'failed',
        };
    }

    /** Only the service's name: the whole address is what lets someone write to that device. */
    private function note(RequestInterface $request, string $why): void
    {
        Log::warning('Notification refused by '.$request->getUri()->getHost().': '.$why);
    }
}
