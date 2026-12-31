<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Support\Security\Audit;
use App\Support\System\HttpsRule;
use App\Support\System\UpdateCheck;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** Settings > System: "Force HTTPS", the check for new versions and the "Source code" link. */
class SystemSwitchesController extends Controller
{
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

    /**
     * Turns the daily "new version" check on or off.
     *
     * @response array{enabled: bool}
     */
    public function updateCheck(Request $request, UpdateCheck $updates): JsonResponse
    {
        $on = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];
        Setting::current()->update(['update_check' => $on]);
        $updates->forget();

        return response()->json(['enabled' => $on]);
    }

    /** Saves where the school publishes its changed code. Empty goes back to this version's address. */
    public function updateSource(Request $request): JsonResponse
    {
        $data = $request->validate(['source_url' => ['present', 'nullable', 'string', 'max:255', 'url:http,https']]);
        $settings = Setting::current();
        $settings->update($data);

        return response()->json(['url' => $settings->sourceUrl(), 'own' => $settings->source_url]);
    }
}
