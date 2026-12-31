<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Rules\PersonRules;
use App\Support\Security\Audit;
use App\Support\System\DatabaseBackup;
use App\Support\System\DatabaseRestore;
use App\Support\System\SavedCopies;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

/** Settings > System: copies of the database (one is saved before every update). */
class BackupController extends Controller
{
    public function __construct(private readonly DatabaseBackup $backups, private readonly SavedCopies $copies) {}

    /**
     * @response array{data: list<array{name: string, size: int, reason: string, created_at: string}>}
     */
    public function index(): JsonResponse
    {
        return response()->json(['data' => $this->copies->list()]);
    }

    /**
     * @response JsonResponse<array{
     *   name: string,
     *   data: list<array{name: string, size: int, reason: string, created_at: string}>
     * }, 201>
     */
    public function store(): JsonResponse
    {
        try {
            $name = $this->backups->create('manual');
            Audit::record('backup_created', detail: $name);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('system.backup_failed', ['error' => $e->getMessage()])], 500);
        }

        return response()->json(['name' => $name, 'data' => $this->copies->list()], 201);
    }

    /** The whole school's data in one file: only for a manager who types their password again. */
    public function download(Request $request, string $name): BinaryFileResponse
    {
        $path = $this->copies->path($name) ?? abort(404);
        $this->confirmPassword($request);
        Audit::record('backup_downloaded', detail: $name);

        $answer = response()->download($path, $name, ['Content-Type' => 'application/gzip'])->setPrivate();
        // The whole school's data: no proxy or browser on the way keeps it.
        $answer->headers->addCacheControlDirective('no-store');

        return $answer;
    }

    /**
     * Puts the copy's data back. A copy of the data as it is now is saved first.
     *
     * @response array{rows: int, saved_before: string}
     */
    public function restore(Request $request, string $name, DatabaseRestore $restore): JsonResponse
    {
        abort_if($this->copies->path($name) === null, 404);
        $this->confirmPassword($request);
        try {
            // Before the copy of now and the line in the activity log: a copy that is refused changes nothing.
            $restore->check($name);
            $before = $this->backups->create('restore', keep: $name);
            Audit::record('backup_restored', detail: $name);
            $rows = $restore->from($name);
        } catch (Throwable $e) {
            report($e);

            return response()->json(['message' => __('system.restore_failed', ['error' => $e->getMessage()])], 500);
        }

        return response()->json(['rows' => $rows, 'saved_before' => $before]);
    }

    public function destroy(Request $request, string $name): Response
    {
        abort_if($this->copies->path($name) === null, 404);
        $this->confirmPassword($request);
        abort_unless($this->copies->delete($name), 404);
        Audit::record('backup_deleted', detail: $name);

        return response()->noContent();
    }

    /**
     * Taking, putting back or deleting a copy is not for whoever finds a
     * manager's computer unlocked: the password is asked again, as for the
     * email account and a new manager.
     */
    private function confirmPassword(Request $request): void
    {
        $request->validate(['current_password' => PersonRules::ownPassword()]);
    }
}
