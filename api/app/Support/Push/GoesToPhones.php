<?php

namespace App\Support\Push;

use App\Enums\NoticeGroup;

/** An email that can also be sent as a notification to a phone or computer. */
interface GoesToPhones
{
    /** Which of the person's choices ("how do you want to hear about...") it goes by. */
    public static function noticeGroup(): NoticeGroup;

    /**
     * Its name in the lists of what was sent, where it stays a month. One that
     * says somebody else's name goes in NameInEmails::NAMING too.
     */
    public static function noticeKind(): string;

    /** In the language of the app at that moment, which is the person's. */
    public function toPush(): PushText;
}
