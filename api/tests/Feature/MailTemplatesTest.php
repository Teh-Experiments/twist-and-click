<?php

namespace Tests\Feature;

use Illuminate\Mail\Markdown;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Emails are written with the templates of this version of the app, the designed one and the plain text one. */
class MailTemplatesTest extends TestCase
{
    private string $folder;

    protected function setUp(): void
    {
        parent::setUp();
        $this->folder = sys_get_temp_dir().'/mail-templates-'.Str::random(8);
        File::makeDirectory($this->folder);
        app('view')->addLocation($this->folder);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->folder);
        Artisan::call('view:clear');
        parent::tearDown();
    }

    public function test_a_changed_template_changes_both_versions_of_the_email(): void
    {
        $this->template('Old words', now()->subHour()->getTimestamp());
        $this->assertBothSay('Old words');

        $this->template('New words', now()->addMinute()->getTimestamp());
        $this->assertBothSay('New words');
    }

    public function test_an_uploaded_version_is_used_even_when_its_files_are_older_than_the_compiled_ones(): void
    {
        config(['dance.version' => '1.0.0']);
        $this->template('Old words', now()->subDays(30)->getTimestamp());
        $this->assertBothSay('Old words');

        // Made last week, uploaded today: the files keep their dates.
        config(['dance.version' => '1.1.0']);
        $this->template('New words', now()->subWeek()->getTimestamp());
        $this->assertBothSay('New words');
    }

    private function template(string $words, int $modified): void
    {
        File::put($this->folder.'/greeting.blade.php', "<x-mail::message>\n{$words}\n</x-mail::message>\n");
        touch($this->folder.'/greeting.blade.php', $modified);
        clearstatcache();
    }

    /** In the order in which an email is sent, as another request would. */
    private function assertBothSay(string $words): void
    {
        $this->app->forgetInstance(Markdown::class);
        $markdown = $this->app->make(Markdown::class);
        $this->assertStringContainsString($words, (string) $markdown->render('greeting'));
        $this->assertStringContainsString($words, (string) $markdown->renderText('greeting'));
    }
}
