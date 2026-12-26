<?php

namespace App\Support\System;

/**
 * The languages of the interface and the emails. Each has its texts in
 * lang/ here and in web/public/i18n, and its name in the web app's
 * language.service.ts.
 */
final class Languages
{
    /** The first one answers whoever asks for a language that is not here. */
    public const ALL = ['es', 'en', 'fr', 'de'];
}
