<?php

use App\Models\Setting;
use App\Models\User;
use App\Support\Achievements\Achievements;
use App\Support\Attendance\SpotAlerts;
use App\Support\Demo\DemoCopies;
use App\Support\Demo\DemoMode;
use App\Support\Demo\Schools\DemoSchools;
use App\Support\Mail\Outbox;
use App\Support\Push\PushQueue;
use App\Support\Recaps\RecapFiles;
use App\Support\Schedule\ScheduleChanges;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactor;
use App\Support\System\DailyUpkeep;
use App\Support\System\DatabaseStatus;
use App\Support\System\GuestSessions;
use App\Support\System\Installation;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schedule;

/*
| The school's hosting runs "php artisan schedule:run" from a scheduled task
| (cron), every five minutes or every minute. See the install guide.
*/

Artisan::command('spots:alerts', function (SpotAlerts $alerts) {
    // While this runs from cron, the app does not need to check while people use it.
    Cache::forever(SpotAlerts::CRON_SEEN, CarbonImmutable::now()->getTimestamp());
    $this->info($alerts->run().' people told about open spots.');
})->purpose('Tell students who asked to hear about open spots');

Artisan::command('push:send', function (PushQueue $phones) {
    $this->info($phones->send().' notifications sent.');
})->purpose('Send the notifications that are waiting to phones and computers');

Artisan::command('outbox:send', function (Outbox $outbox) {
    Cache::forever(SpotAlerts::CRON_SEEN, CarbonImmutable::now()->getTimestamp());
    $this->info($outbox->send().' emails sent.');
})->purpose('Send the waiting emails, within the hourly limit');

Artisan::command('two-factor:off {email : The account that lost its phone and recovery codes}', function (TwoFactor $twoFactor) {
    $user = User::query()->where('email', $this->argument('email'))->first();
    if ($user === null) {
        $this->error('No account with that email.');

        return 1;
    }
    $twoFactor->disable($user);
    Audit::record('two_factor_off', $user, 'artisan');
    $this->info("Two-step login is off for {$user->email}: they log in with their password and can turn it on again.");

    return 0;
})->purpose('Turn off two-step login for an account (only someone with access to the hosting can)');

Artisan::command('demo:reset {--force : Run without asking} {--school= : swingeando, bosque or cabaret (default: DANCE_DEMO_SCHOOL)}', function (DemoMode $demo) {
    try {
        $school = DemoSchools::get($this->option('school') ?: config('dance.demo_school'));
    } catch (InvalidArgumentException $e) {
        $this->error($e->getMessage());

        return 1;
    }
    // A local development copy can swap its example school too: it starts again from the seeder.
    if (! DemoMode::enabled() && app()->isLocal()) {
        if (! $this->option('force') && ! $this->confirm("Delete everything and load {$school->name()} with the local accounts?")) {
            return 1;
        }
        config(['dance.demo_school' => $school->key()]);
        $this->call('migrate:fresh', ['--seed' => true, '--force' => true]);
        $this->info("Local copy loaded with {$school->name()}: manager@example.com, teacher@example.com and student@example.com, password \"password\".");

        return 0;
    }
    if (! DemoMode::enabled()) {
        $this->error('Only for the public demo (DANCE_DEMO_MODE=true) or a local copy (APP_ENV=local).');

        return 1;
    }
    if (! $this->option('force') && ! $this->confirm("Delete the visitors' copies and load {$school->name()} again?")) {
        return 1;
    }
    $demo->reset($school);
    $this->info("The demo starts again from {$school->name()}.");

    return 0;
})->purpose('Public demo or local copy: load an example school again');

if (DemoMode::enabled()) {
    // Only the example school is shared: each visitor's copy does the rest while they use it (RunDueTasks).
    Schedule::call(fn () => app(DemoCopies::class)->clean())->everyMinute()->name('demo:clean');
    // The example school is made again every night, at 4:00 school time.
    Schedule::call(fn () => Artisan::call('demo:reset', ['--force' => true]))->name('demo:reset')->dailyAt('04:00')
        ->timezone(rescue(fn () => Setting::loaded()?->timezone, null, false) ?: 'Europe/Madrid');
} else {
    // As for the pages: not before the school is installed, nor while a new version waits for "Update now",
    // whose code expects tables that are not there yet.
    $ready = fn () => Installation::isInstalled() && ! app(DatabaseStatus::class)->updateRequired();
    $everyRun = fn (string $name, callable $work) => Schedule::call($work)->everyMinute()->name($name)->when($ready);

    // The activity log keeps a year. Once a day, but looked at in every run: a daily() task
    // is skipped for ever where the hosting never starts this at exactly 00:00.
    $everyRun('audit:prune', fn () => Audit::pruneIfDue());
    // Badges of students who have not opened the app, so the managers' figures cover everyone. Once an hour,
    // but looked at in every run, for the same reason: hourly() waits for minute 0.
    $everyRun('achievements:refresh', fn () => app(Achievements::class)->refreshIfDue());
    // Class recap videos past their last day, and uploads nobody finished. Once a day, as the activity log.
    $everyRun('recaps:clean', fn () => app(RecapFiles::class)->cleanIfDue());
    // A copy of the database, the secret files closed to other hosting accounts, and the data of
    // students who left long ago, where the school asked for that. Once a day too.
    $everyRun('upkeep:daily', fn () => app(DailyUpkeep::class)->runIfDue());
    // Sessions of visitors who never logged in, past the newest few thousand.
    $everyRun('sessions:trim', fn () => app(GuestSessions::class)->trim());
    // Weekly classes whose new day, time or room starts today. Once a day too.
    $everyRun('classes:changes', fn () => app(ScheduleChanges::class)->applyDueOnce());
    // In this same process, never with Schedule::command(): that starts another PHP, which many hostings
    // don't allow (proc_open is off). After ten minutes a run that was cut short no longer holds back the next.
    $everyRun('spots:alerts', fn () => Artisan::call('spots:alerts'))->withoutOverlapping(10);
    // After the open spot check, so what it says leaves in the same minute; phones first, so what cannot reach them goes by email.
    $everyRun('push:send', fn () => Artisan::call('push:send'))->withoutOverlapping(10);
    $everyRun('outbox:send', fn () => Artisan::call('outbox:send'))->withoutOverlapping(10);
}
