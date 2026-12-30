<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Support\Security\Audit;
use App\Support\System\DatabaseBackup;
use App\Support\System\DatabaseRestore;
use App\Support\System\HttpsRule;
use App\Support\System\SavedCopies;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Throwable;

/**
 * Settings > System: copies of the database (one is saved before every
 * update) and the "Force HTTPS" switch.
 */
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

    public function destroy(Request $request, string $name): JsonResponse
    {
        abort_if($this->copies->path($name) === null, 404);
        $this->confirmPassword($request);
        abort_unless($this->copies->delete($name), 404);
        Audit::record('backup_deleted', detail: $name);

        return response()->json(null, 204);
    }

    /**
     * Taking, putting back or deleting a copy is not for whoever finds a
     * manager's computer unlocked: the password is asked again, as for the
     * email account and a new manager.
     */
    private function confirmPassword(Request $request): void
    {
        $request->validate(['current_password' => ['bail', 'required', 'string', 'current_password']]);
    }

    /**
     * Turns "Force HTTPS" on or off. Only from a page opened with https, so
     * the certificate is known to work: otherwise nobody could open the app.
     *
     * @response array{enabled: bool, in_file: bool}
     */
    public function https(Request $request, HttpsRule $rule): JsonResponse
    {
        $on = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        if ($on && ! $request->isSecure()) {
            throw ValidationException::withMessages(['enabled' => __('system.https_needs_https')]);
        }
        if (! $rule->apply($on)) {
            throw ValidationException::withMessages(['enabled' => __('system.https_not_writable')]);
        }
        Setting::current()->update(['force_https' => $on]);
        Audit::record($on ? 'https_on' : 'https_off');

        return response()->json(['enabled' => $on, 'in_file' => $rule->inFile()]);
    }
}
