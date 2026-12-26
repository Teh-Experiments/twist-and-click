<?php

namespace App\Support\Mail;

use Illuminate\Mail\Markdown;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\HtmlString;
use Illuminate\View\Engines\CompilerEngine;

/**
 * Emails carry a plain text version for watches, notifications and mail apps
 * that show no HTML. Laravel makes it from the same template without reading
 * the Markdown, so the marks SchoolMail::text() puts in names and notes would
 * show ("See you there\!"). They are taken out here: plain text has no links to fake.
 * A link written out as its own address ("[https://...](https://...)", under the
 * button of an invitation) is left once, or mail apps would open the two as one.
 */
class MailMarkdown extends Markdown
{
    /** @param  array<string, mixed>  $data */
    public function render($view, array $data = [], $inliner = null): HtmlString
    {
        $this->refreshTemplates();

        return parent::render($view, $data, $inliner);
    }

    /** @param  array<string, mixed>  $data */
    public function renderText($view, array $data = []): HtmlString
    {
        $this->refreshTemplates();
        $text = preg_replace('/\[(https?:[^\]\s]+)\]\(\1\)/', '$1', (string) parent::renderText($view, $data)) ?? '';

        return new HtmlString(preg_replace('/\\\\([\\\\`*_\[\]()!#|~.=+-])/', '$1', $text) ?? '');
    }

    /**
     * Never write with the compiled templates of another version of the app.
     * Laravel goes by the files' dates, and those of an uploaded version can
     * be older than what the last one compiled. It also compiles a template
     * once for each version of the email, but looks for changes in only the
     * first of the two that a request writes: the plain text stayed old.
     */
    private function refreshTemplates(): void
    {
        $file = config('view.compiled').'/.version';
        $version = (string) config('dance.version');
        if (! is_file($file) || file_get_contents($file) !== $version) {
            Artisan::call('view:clear');
            rescue(fn () => file_put_contents($file, $version), report: false);
        }

        $engine = $this->view->getEngineResolver()->resolve('blade');
        if ($engine instanceof CompilerEngine) {
            $engine->forgetCompiledOrNotExpired();
        }
    }
}
