<?php

namespace Tests\Support;

use App\Models\PushDevice;
use App\Models\User;
use App\Support\Push\PushClient;
use App\Support\Push\PushKeys;
use GuzzleHttp\Client;
use GuzzleHttp\Promise\Create;
use GuzzleHttp\Psr7\Response;
use Psr\Http\Message\RequestInterface;

/**
 * Stands in for Google's, Apple's... services and for the phones behind them:
 * keeps what the app sends and opens it with each phone's own keys, as a
 * browser does (RFC 8291), so the tests read what a person would.
 */
class FakePushService
{
    /** @var list<RequestInterface> */
    public array $requests = [];

    /** @var array<string, int|\Throwable> by address: what to answer instead of "taken" */
    public array $answers = [];

    /** @var array<string, array{private: \OpenSSLAsymmetricKey, public: string, secret: string}> by address */
    private array $phones = [];

    public static function start(): self
    {
        $service = new self;
        app()->bind(PushClient::HTTP, fn () => new Client(['http_errors' => false, 'handler' => function (RequestInterface $request) use ($service) {
            $service->requests[] = $request;
            $answer = $service->answers[(string) $request->getUri()] ?? 201;

            return $answer instanceof \Throwable ? Create::rejectionFor($answer) : Create::promiseFor(new Response($answer));
        }]));

        return $service;
    }

    /** What a browser gives the app when someone accepts notifications. @return array{endpoint: string, public_key: string, auth_token: string} */
    public function browser(string $name = 'phone'): array
    {
        $endpoint = "https://fcm.googleapis.com/fcm/send/{$name}";
        $private = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        $public = self::point(openssl_pkey_get_details($private)['ec']);
        $this->phones[$endpoint] = ['private' => $private, 'public' => $public, 'secret' => random_bytes(16)];

        return ['endpoint' => $endpoint, 'public_key' => self::url($public), 'auth_token' => self::url($this->phones[$endpoint]['secret'])];
    }

    /** Someone with notifications turned on. */
    public function phoneOf(User $user, string $name = 'phone'): PushDevice
    {
        // As in the app, where the browser needs the school's key first.
        app(PushKeys::class)->public();
        $browser = $this->browser($name);

        return PushDevice::query()->create(['user_id' => $user->id, 'endpoint_hash' => hash('sha256', $browser['endpoint']), 'name' => 'Chrome · Android'] + $browser);
    }

    /** @return list<array<string, string>> what this phone has shown, in order: title, body, navigate, lang */
    public function shown(string $name = 'phone'): array
    {
        $mine = array_filter($this->requests, fn (RequestInterface $r) => (string) $r->getUri() === "https://fcm.googleapis.com/fcm/send/{$name}");

        return array_values(array_map(fn (RequestInterface $r) => json_decode($this->open($r), true, flags: JSON_THROW_ON_ERROR)['notification'], $mine));
    }

    private function open(RequestInterface $request): string
    {
        $phone = $this->phones[(string) $request->getUri()];
        $body = (string) $request->getBody();
        $salt = substr($body, 0, 16);
        $sender = substr($body, 21, ord($body[20]));
        $sealed = substr($body, 21 + strlen($sender));

        $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200').$sender;
        $theirs = openssl_pkey_get_public("-----BEGIN PUBLIC KEY-----\n".base64_encode($der)."\n-----END PUBLIC KEY-----");
        $shared = str_pad((string) openssl_pkey_derive($theirs, $phone['private']), 32, "\0", STR_PAD_LEFT);
        $ikm = hash_hkdf('sha256', $shared, 32, "WebPush: info\0".$phone['public'].$sender, $phone['secret']);
        $key = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);
        $text = openssl_decrypt(substr($sealed, 0, -16), 'aes-128-gcm', $key, OPENSSL_RAW_DATA, $nonce, substr($sealed, -16));

        // The text ends in a 2, and after it only padding.
        return substr(rtrim((string) $text, "\0"), 0, -1);
    }

    /** @param  array{x: string, y: string}  $ec */
    private static function point(array $ec): string
    {
        return "\x04".str_pad($ec['x'], 32, "\0", STR_PAD_LEFT).str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
    }

    private static function url(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }
}
