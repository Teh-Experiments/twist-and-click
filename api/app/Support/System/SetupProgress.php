<?php

namespace App\Support\System;

use App\Enums\Role;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\OutboxMessage;
use App\Models\Room;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Attendance\SpotAlerts;
use App\Support\Demo\DemoSchool;
use App\Support\Mail\SchoolMail;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;

/**
 * Which first steps the school has done, for the manager's "Getting started"
 * checklist on Today. Each step is true once done; `example_removed` is null
 * when the example school was never loaded, so the step is not shown.
 */
class SetupProgress
{
    public function __construct(
        private readonly SessionScheduler $scheduler,
        private readonly DemoSchool $demo,
    ) {}

    /** @return array<string, bool|null> */
    public function steps(): array
    {
        $students = User::query()
            ->where('role', Role::Student->value)
            ->where('active', true)
            ->where('email', 'not like', '%@'.DemoSchool::EMAIL_DOMAIN);

        return [
            'disciplines' => Discipline::query()->where('active', true)->whereHas('levels')->exists(),
            'rooms' => Room::query()->exists(),
            'term' => Term::query()->where('ends_on', '>=', $this->scheduler->today()->toDateString())->exists(),
            'classes' => DanceClass::query()->where('active', true)->exists(),
            'email' => SchoolMail::configured() && $this->emailWorks(clone $students),
            // Optional: students and teachers see it in their profile.
            'contact' => filled(Setting::loaded()?->contact_phone) || filled(Setting::loaded()?->contact_email),
            // Optional: without it the open spot emails still go out, only later.
            'scheduled_task' => Cache::has(SpotAlerts::CRON_SEEN),
            'students' => (clone $students)->exists(),
            // A student is waiting for an invitation (invited_at) or has set
            // their own password from one, which sets a remember token.
            'invitations' => (clone $students)->where(fn ($q) => $q->whereNotNull('invited_at')->orWhereNotNull('remember_token'))->exists(),
            'example_removed' => $this->demo->isLoaded() ? false : null,
        ];
    }

    /**
     * An account typed in Settings may have a wrong password: the step is
     * done once an email has left (the test, an invitation or any other), or
     * a student has set their password from one.
     *
     * @param  Builder<User>  $students
     */
    private function emailWorks(Builder $students): bool
    {
        return Setting::loaded()?->mail_tested_at !== null
            || OutboxMessage::query()->where('status', OutboxMessage::SENT)->exists()
            || $students->whereNotNull('remember_token')->exists();
    }
}
