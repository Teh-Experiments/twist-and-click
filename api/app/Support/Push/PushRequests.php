<?php

namespace App\Support\Push;

use App\Models\PushDevice;
use GuzzleHttp\Client;
use GuzzleHttp\Psr7\HttpFactory;
use Minishlink\WebPush\ContentEncoding;
use Minishlink\WebPush\Notification;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Psr\Http\Message\RequestInterface;
use Psr\Log\NullLogger;

/**
 * The library that encrypts and signs notifications, only up to the request:
 * its own way of sending many at once needs a package that does not work with
 * the version of Guzzle that Laravel uses, so PushClient sends them.
 */
class PushRequests extends WebPush
{
    /** @param  array{subject: string, publicKey: string, privateKey: string}  $vapid */
    public function __construct(array $vapid)
    {
        $factory = new HttpFactory;
        // The logger takes a notice about optional PHP extensions, which Laravel would turn into an error.
        parent::__construct(['VAPID' => $vapid], [], new Client, $factory, $factory, null, new NullLogger);
        $this->setReuseVAPIDHeaders(true);
    }

    /** @param  int  $ttl  seconds the service keeps trying when the device is off */
    public function to(PushDevice $device, string $payload, int $ttl): RequestInterface
    {
        $this->queueNotification(
            new Subscription($device->endpoint, $device->public_key, $device->auth_token, ContentEncoding::aes128gcm),
            $payload,
            // "High": also to a phone that is saving battery.
            ['TTL' => $ttl, 'urgency' => 'high'],
        );
        /** @var list<Notification> $queued */
        $queued = $this->notifications;
        $this->notifications = [];

        return $this->prepare($queued)[0];
    }
}
