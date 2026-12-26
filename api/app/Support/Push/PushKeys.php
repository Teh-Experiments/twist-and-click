<?php

namespace App\Support\Push;

use App\Models\PushDevice;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;
use Minishlink\WebPush\VAPID;

/**
 * The school's own pair of keys, which signs every notification: browsers
 * only take the ones signed with the key they were given when the person
 * turned them on. Made once, the first time someone asks for it.
 */
class PushKeys
{
    /** The half that browsers are given. */
    public function public(): string
    {
        return $this->pair()['publicKey'];
    }

    /** @return array{subject: string, publicKey: string, privateKey: string} */
    public function vapid(): array
    {
        // Who sends them, for the push service to complain to: only https counts, and browsers ask for it too.
        return ['subject' => (string) preg_replace('#^http://#', 'https://', (string) config('app.url'))] + $this->pair();
    }

    /** @return array{publicKey: string, privateKey: string} */
    private function pair(): array
    {
        return $this->saved(Setting::current()) ?? DB::transaction(function () {
            // Two people turning them on at once must be given the same key.
            $settings = Setting::query()->lockForUpdate()->firstOrFail();
            $saved = $this->saved($settings);
            if ($saved !== null) {
                Setting::forget();

                return $saved;
            }
            $pair = VAPID::createVapidKeys();
            // Without the old key (a new api/.env beside an old database) no device could be written to any more.
            PushDevice::query()->delete();
            $settings->forceFill(['push_public_key' => $pair['publicKey'], 'push_private_key' => $pair['privateKey']])->save();

            return ['publicKey' => $pair['publicKey'], 'privateKey' => $pair['privateKey']];
        }, attempts: 3);
    }

    /** @return array{publicKey: string, privateKey: string}|null */
    private function saved(Setting $settings): ?array
    {
        return $settings->push_public_key !== null && $settings->push_private_key !== null
            ? ['publicKey' => $settings->push_public_key, 'privateKey' => $settings->push_private_key] : null;
    }
}
