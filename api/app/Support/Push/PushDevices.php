<?php

namespace App\Support\Push;

use App\Models\PushDevice;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoMode;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/** The phones and computers where each person turned notifications on. */
class PushDevices
{
    /** More than anyone uses; past it the oldest goes. */
    private const MOST = 10;

    /** How long one that is gone is remembered, for its browser to come back. */
    private const GONE_DAYS = 90;

    /** Whether the school sends notifications at all. The public demo doesn't. */
    public static function enabled(): bool
    {
        return ! DemoMode::enabled() && (bool) (Setting::loaded()->push_enabled ?? true);
    }

    /** @return array{on: int, of: int} how many have them on somewhere, of those who answered their invitation */
    public static function people(): array
    {
        $people = User::query()->where('active', true)->whereNull('invited_at');

        return ['on' => (clone $people)->has('pushDevices')->count(), 'of' => $people->count()];
    }

    /**
     * This browser is $user's now, whoever had turned them on in it before:
     * a shared computer must not show one person's news to another.
     */
    public function add(User $user, string $endpoint, string $publicKey, string $authToken, string $name): PushDevice
    {
        return DB::transaction(function () use ($user, $endpoint, $publicKey, $authToken, $name) {
            User::lock($user->id);
            $device = PushDevice::query()->updateOrCreate(['endpoint_hash' => hash('sha256', $endpoint)], [
                'user_id' => $user->id, 'endpoint' => $endpoint, 'public_key' => $publicKey, 'auth_token' => $authToken, 'name' => $name, 'gone_at' => null,
            ]);
            $keep = PushDevice::query()->where('user_id', $user->id)->orderByDesc('updated_at')->orderByDesc('id')->limit(self::MOST)->pluck('id');
            PushDevice::query()->where('user_id', $user->id)->whereNotIn('id', $keep->push($device->id))->delete();

            return $device;
        }, attempts: 3);
    }

    /**
     * This person's devices that their browsers' services no longer know: a
     * browser can change its address while the app is closed. The one that
     * finds itself here turns itself on again; one that was taken off, or
     * forgotten after a new password, does not.
     *
     * @return list<int>
     */
    public static function gone(User $user): array
    {
        return PushDevice::query()->where('user_id', $user->id)->whereNotNull('gone_at')->orderBy('id')->get()
            ->map(fn (PushDevice $d): int => $d->id)->values()->all();
    }

    public static function prune(): int
    {
        return PushDevice::query()->where('gone_at', '<', CarbonImmutable::now()->subDays(self::GONE_DAYS))->delete();
    }

    /** After a password change, a deactivation or a deletion of data: whoever had the account elsewhere gets no more. */
    public static function forget(User $user): void
    {
        // A password can be reset while an update of the database is still to be run.
        if (Schema::hasTable('push_devices')) {
            PushDevice::query()->where('user_id', $user->id)->delete();
        }
    }
}
