<?php

namespace Tests\Unit;

use App\Support\System\AppFolder;
use PHPUnit\Framework\TestCase;

class AppFolderTest extends TestCase
{
    public function test_finds_the_folder_from_the_front_controller(): void
    {
        $this->assertSame('', AppFolder::fromScript('/api/public/index.php'));
        $this->assertSame('/classes', AppFolder::fromScript('/classes/api/public/index.php'));
        $this->assertSame('/a/b', AppFolder::fromScript('\\a\\b\\api\\public\\index.php'));
        $this->assertSame('', AppFolder::fromScript('/index.php'), 'php artisan serve');
        $this->assertSame('', AppFolder::fromScript(null));
    }

    public function test_takes_the_folder_off_the_request_address(): void
    {
        $server = ['SCRIPT_NAME' => '/classes/api/public/index.php', 'REQUEST_URI' => '/classes/api/manager/system?x=1'];
        AppFolder::strip($server);
        $this->assertSame('/api/manager/system?x=1', $server['REQUEST_URI']);

        $root = ['SCRIPT_NAME' => '/api/public/index.php', 'REQUEST_URI' => '/api/session'];
        AppFolder::strip($root);
        $this->assertSame('/api/session', $root['REQUEST_URI']);
    }
}
