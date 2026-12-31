<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Support\Security\Audit;
use App\Support\System\DatabaseBackup;
use App\Support\System\DatabaseStatus;
use App\Support\System\SystemInfo;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Settings > System: what it shows, and the database update after uploading a
 * new version. The rest of that page has controllers of its own.
 *
 * These routes stay open while an update is pending, so a manager can run it.
 */
class SystemController extends Controller
{
    public function show(SystemInfo $info): JsonResponse
    {
        return response()->json($info->present());
    }

    /** Applies the new version's database changes, after saving a copy of the database. */
    public function update(DatabaseStatus $status, DatabaseBackup $backups): JsonResponse
    {
        // Two managers, or two clicks: the second is told that it is running already.
        $lock = Cache::lock('system:update', 600);
        abort_unless($lock->get(), 409, __('system.update_running'));
        try {
            return $this->runUpdate($status, $backups);
        } finally {
            $lock->release();
        }
    }

    private function runUpdate(DatabaseStatus $status, DatabaseBackup $backups): JsonResponse
    {
        try {
            // Without zlib no copy can be written: update anyway rather than never.
            $backup = $status->updateRequired() && DatabaseBackup::available() ? $backups->create('update') : null;
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('system.backup_failed', ['error' => $e->getMessage()])], 500);
        }

        try {
            $applied = $status->update();
            Audit::record('update', detail: (string) config('dance.version'));
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('system.update_failed', ['error' => $e->getMessage()])], 500);
        }

        return response()->json(['applied' => $applied, 'backup' => $backup]);
    }
}
