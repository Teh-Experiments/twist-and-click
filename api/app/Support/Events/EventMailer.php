<?php

namespace App\Support\Events;

use App\Enums\Role;
use App\Mail\EventNews;
use App\Models\Event;
use App\Models\User;
use App\Support\Push\Notices;

/** Tells every active student who wants news about events, the way each chose. */
class EventMailer
{
    public function __construct(private readonly Notices $notices) {}

    /** @return int how many it leaves for */
    public function tell(Event $event, string $what): int
    {
        $students = User::query()->where('role', Role::Student->value)->where('active', true)->with('pushDevices')->get();

        return $students->filter(fn (User $student) => Notices::leaves($this->notices->tell($student, new EventNews($event, $what))))->count();
    }
}
