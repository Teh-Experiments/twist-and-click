<?php

namespace App\Support\Push;

/** An email that can also be sent as a notification to a phone or computer. */
interface GoesToPhones
{
    /** In the language of the app at that moment, which is the person's. */
    public function toPush(): PushText;
}
