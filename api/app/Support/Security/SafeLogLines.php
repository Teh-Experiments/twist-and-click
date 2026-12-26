<?php

namespace App\Support\Security;

use Illuminate\Log\Logger;
use Monolog\Formatter\LineFormatter;
use Monolog\Handler\FormattableHandlerInterface;
use Monolog\Level;
use Monolog\LogRecord;

/**
 * An entry of the log starts at the beginning of a line, and nothing else
 * does: the lines after its first are indented. So a text someone typed, with
 * line breaks and copied into an error, cannot pass for an entry of its own in
 * the diagnostic info a manager copies. Emails written to the log while
 * developing (debug entries) stay as they are.
 */
class SafeLogLines extends LineFormatter
{
    public function __construct()
    {
        // As Laravel's own: line breaks and stack traces are kept.
        parent::__construct(null, 'Y-m-d H:i:s', true, true, true);
    }

    /** Called by Laravel for the channels that name this class in config/logging.php ("tap"). */
    public function __invoke(Logger $logger): void
    {
        foreach ($logger->getHandlers() as $handler) {
            if ($handler instanceof FormattableHandlerInterface) {
                $handler->setFormatter($this);
            }
        }
    }

    public function format(LogRecord $record): string
    {
        $entry = parent::format($record);

        return $record->level === Level::Debug ? $entry : (string) preg_replace('/(\r\n|\r|\n)(?=[^\r\n])/', '$1    ', $entry);
    }
}
