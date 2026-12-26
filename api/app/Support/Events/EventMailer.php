<?php

namespace App\Support\Events;

use App\Enums\NoticeGroup;
use App\Enums\Role;
use App\Mail\EventNews;
use App\Models\Event;
use App\Models\User;
use App\Support\Push\Notices;

/** Tells every active student who wants news about events, the way each chose. */
class EventMailer
{
    public function __construct(private readonly Notices $notices) {}

    /** @return int how many were told */
    public function tell(Event $event, string $what): int
    {
        $students = User::query()->where('role', Role::Student->value)->where('active', true)->with('pushDevices')->get();

        return $students->filter(fn (User $student) => $this->notices->tell($student, new EventNews($event, $what), NoticeGroup::Events, 'event') !== null)->count();
    }
}
