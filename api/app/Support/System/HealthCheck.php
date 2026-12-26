<?php

namespace App\Support\System;

use App\Enums\Role;
use App\Models\AuditEvent;
use App\Models\Setting;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Mail\SchoolMail;
use App\Support\Mail\SenderDomain;
use App\Support\Push\PushDevices;
use App\Support\Push\PushServices;
use App\Support\Recaps\RecapAccess;
use App\Support\Recaps\RecapFiles;
use App\Support\Security\PrivateFiles;
use App\Support\Security\TwoFactor;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;

/**
 * Settings > System > Health: the checks from the install guide's security
 * list, run by the app itself. Each check is "ok", "warn", "fail" or
 * "unknown" (could not be checked here), with details for the page.
 */
class HealthCheck
{
    public const OK = 'ok';

    public const WARN = 'warn';

    public const FAIL = 'fail';

    public const UNKNOWN = 'unknown';

    /** Below this much free disk space the check warns; below a fifth of it, fails. */
    public const DISK_WARN_BYTES = 500 * 1024 * 1024;

    /** With no copy of the database newer than this many days, the daily copy has stopped. */
    public const COPY_FAIL_DAYS = 2;

    /** Without a copy downloaded in this many days, the copies are only on the hosting. */
    public const DOWNLOAD_WARN_DAYS = 30;

    public function __construct(
        private readonly SpotAlerts $alerts,
        private readonly PrivateFiles $privateFiles,
        private readonly RecapFiles $recaps,
        private readonly SenderDomain $sender,
        private readonly OwnFiles $files,
        private readonly DatabaseBackup $backups,
        private readonly PushServices $pushServices,
    ) {}

    /** @return list<array{key: string, state: string, detail: array<string, mixed>|null}> */
    public function run(Request $request): array
    {
        return [
            $this->check('https', $request->isSecure() ? self::OK : self::FAIL),
            $this->check('debug', config('app.debug') ? self::FAIL : self::OK),
            $this->check('env_private', $this->envPrivate(), ['url' => $this->envUrl()]),
            $this->cron(),
            $this->mail(),
            // Only when emails leave from an address.
            ...($this->sender->domain() ? [$this->sender()] : []),
            $this->writable(),
            $this->ownFiles(),
            $this->copies(),
            $this->disk(),
            $this->php(),
            ...array_map($this->extension(...), array_values(config('dance.optional_extensions'))),
            $this->twoFactor(),
            // Only for schools that use them.
            ...(RecapAccess::enabled() ? [$this->recaps()] : []),
            ...(PushDevices::enabled() ? [$this->push()] : []),
        ];
    }

    /** api/.env, the database file, logs and copies cannot be downloaded (see PrivateFiles). */
    private function envPrivate(): string
    {
        return $this->privateFiles->check((string) config('app.url'));
    }

    private function envUrl(): string
    {
        return rtrim((string) config('app.url'), '/').'/api/.env';
    }

    /** @return array{key: string, state: string, detail: array<string, mixed>|null} */
    private function cron(): array
    {
        $last = cache(SpotAlerts::CRON_SEEN);
        $when = $last ? CarbonImmutable::createFromTimestamp($last)->toIso8601ZuluString() : null;
        // Without it the app still sends, from page visits, only less on time.
        $state = $this->alerts->cronSeen() ? self::OK : self::WARN;

        return $this->check('cron', $state, ['last_run' => $when]);
    }

    /** @return array{key: string, state: string, detail: array<string, mixed>|null} */
    private function mail(): array
    {
        $tested = Setting::current()->mail_tested_at;
        $state = match (true) {
            ! SchoolMail::configured() => self::FAIL,
            $tested === null => self::WARN,
            default => self::OK,
        };

        return $this->check('mail', $state, ['tested_at' => $tested?->toIso8601ZuluString()]);
    }

    /**
     * SPF and DKIM: the domain's records that say its emails are genuine.
     *
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function sender(): array
    {
        $found = $this->sender->check();
        $state = match ($found) {
            SenderDomain::BOTH, SenderDomain::PROVIDER => self::OK,
            SenderDomain::ONLY_DKIM => self::WARN,
            // DKIM may be there under a name the app cannot guess.
            SenderDomain::ONLY_SPF, SenderDomain::NO_ANSWER => self::UNKNOWN,
            default => self::FAIL,
        };

        return $this->check('sender', $state, ['domain' => $this->sender->domain(), 'found' => $found]);
    }

    /** @return array{key: string, state: string, detail: array<string, mixed>|null} */
    private function writable(): array
    {
        $folders = ['storage/app', 'storage/framework/cache', 'storage/framework/sessions', 'storage/framework/views', 'storage/logs', 'bootstrap/cache'];
        $closed = array_values(array_filter($folders, fn (string $f) => ! is_writable(base_path($f))));

        return $this->check('writable', $closed ? self::FAIL : self::OK, $closed ? ['folders' => array_map(fn ($f) => 'api/'.$f, $closed)] : null);
    }

    /**
     * api/.env, the copies and the logs are for the school's hosting account only (see OwnFiles).
     *
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function ownFiles(): array
    {
        // Since the last daily tidy-up there may be a new log, or a copy uploaded by hand: nothing to warn about if it can be closed now.
        if ($this->files->ours()) {
            $this->files->closeAll();
        }
        $open = $this->files->openToOthers();

        if (! $open) {
            return $this->check('own_files', self::OK);
        }

        // Where PHP is a user the whole server shares, "600" would stop the app: nothing for the school to fix by hand.
        return $this->check('own_files', $this->files->ours() ? self::WARN : self::UNKNOWN, ['files' => $open]);
    }

    /**
     * A copy of the database is saved every day (DailyUpkeep); one older than
     * two days means that stopped. And copies only help while they exist: a
     * manager should download one now and then, in case the hosting is lost.
     *
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function copies(): array
    {
        $last = $this->backups->newest();
        $downloaded = AuditEvent::query()->where('action', 'backup_downloaded')->max('created_at');
        $downloaded = $downloaded ? CarbonImmutable::parse($downloaded) : null;
        $state = match (true) {
            $last === null || $last->lt(now()->subDays(self::COPY_FAIL_DAYS)) => self::FAIL,
            $downloaded === null || $downloaded->lt(now()->subDays(self::DOWNLOAD_WARN_DAYS)) => self::WARN,
            default => self::OK,
        };

        return $this->check('copies', $state, ['last_copy' => $last?->toIso8601ZuluString(), 'last_download' => $downloaded?->toIso8601ZuluString()]);
    }

    /** @return array{key: string, state: string, detail: array<string, mixed>|null} */
    private function disk(): array
    {
        // Some hostings turn this function off.
        $free = function_exists('disk_free_space') ? @disk_free_space(storage_path()) : false;
        if ($free === false) {
            return $this->check('disk', self::UNKNOWN);
        }
        $state = match (true) {
            $free < self::DISK_WARN_BYTES / 5 => self::FAIL,
            $free < self::DISK_WARN_BYTES => self::WARN,
            default => self::OK,
        };

        return $this->check('disk', $state, ['free' => (int) $free]);
    }

    /** @return array{key: string, state: string, detail: array<string, mixed>|null} */
    private function php(): array
    {
        $branch = PHP_MAJOR_VERSION.'.'.PHP_MINOR_VERSION;
        /** @var array<string, string> $ends */
        $ends = config('dance.php_support_ends');
        $end = isset($ends[$branch]) ? CarbonImmutable::parse($ends[$branch])->endOfDay() : null;
        $newest = array_key_last($ends);
        $state = match (true) {
            $end === null => version_compare($branch, (string) $newest, '>') ? self::OK : self::UNKNOWN,
            $end->isPast() => self::FAIL,
            $end->subMonths(6)->isPast() => self::WARN,
            default => self::OK,
        };

        return $this->check('php', $state, ['version' => PHP_VERSION, 'support_ends' => $end?->toDateString()]);
    }

    /**
     * One the app can do without: zip, to add a skin from a ZIP.
     *
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function extension(string $name): array
    {
        return $this->check($name, extension_loaded($name) ? self::OK : self::WARN);
    }

    /**
     * Managers can copy the whole school's data: each should log in with a
     * code from an authenticator app too. A warning, not a failure.
     *
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function twoFactor(): array
    {
        $without = User::query()->where('role', Role::Manager)->where('active', true)
            ->get()->reject(fn (User $m) => TwoFactor::enabled($m))->pluck('name')->values()->all();

        return $this->check('two_factor', $without ? self::WARN : self::OK, $without ? ['managers' => $without] : null);
    }

    /**
     * The hosting must let the app reach the services that take notifications
     * to phones. Only a warning: what cannot be sent goes by email.
     *
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function push(): array
    {
        $closed = $this->pushServices->unreachable();

        return $this->check('push', $closed ? self::WARN : self::OK, $closed ? ['services' => $closed] : null);
    }

    /** @return array{key: string, state: string, detail: array<string, mixed>|null} */
    private function recaps(): array
    {
        $used = $this->recaps->used();
        $limit = RecapFiles::limit();
        $state = match (true) {
            ! $this->recaps->ready() => self::FAIL,
            $used > $limit * 0.9 => self::WARN,
            default => self::OK,
        };

        return $this->check('recaps', $state, ['used' => $used, 'limit' => $limit]);
    }

    /**
     * @param  array<string, mixed>|null  $detail
     * @return array{key: string, state: string, detail: array<string, mixed>|null}
     */
    private function check(string $key, string $state, ?array $detail = null): array
    {
        return ['key' => $key, 'state' => $state, 'detail' => $detail];
    }
}
