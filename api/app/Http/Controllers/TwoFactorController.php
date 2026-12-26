<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactor;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Profile > Two-step login: turning the authenticator app on and off. */
class TwoFactorController extends Controller
{
    public function __construct(private readonly TwoFactor $twoFactor) {}

    /** Step 1: a new secret for the app (as a QR code in the page). */
    public function store(Request $request): JsonResponse
    {
        $this->ensureAllowed($request);
        $request->validate(['current_password' => ['bail', 'required', 'string', 'current_password']]);
        abort_if(TwoFactor::enabled($request->user()), 422, __('auth.two_factor_already'));

        return response()->json($this->twoFactor->start($request->user()));
    }

    /**
     * Step 2: the first code from the app turns it on; the recovery codes are shown once.
     *
     * @response array{recovery_codes: list<string>, user: UserResource}
     */
    public function confirm(Request $request): JsonResponse
    {
        $this->ensureAllowed($request);
        $code = $request->validate(['code' => ['required', 'string', 'max:20']])['code'];
        $codes = $this->twoFactor->confirm($request->user(), $code);
        if ($codes === null) {
            throw ValidationException::withMessages(['code' => __('auth.two_factor_wrong')]);
        }

        // Whoever is logged in elsewhere, maybe with a stolen password, has to come in again, with a code.
        $request->user()->forceFill(['remember_token' => Str::random(60)])->save();
        if (config('session.driver') === 'database') {
            DB::table((string) config('session.table'))->where('user_id', $request->user()->id)
                ->where('id', '!=', $request->session()->getId())->delete();
        }

        Audit::record('two_factor_on');

        return response()->json(['recovery_codes' => $codes, 'user' => new UserResource($request->user())]);
    }

    /** Always possible, also once the school no longer allows turning it on, except for managers the school asks it of. */
    public function destroy(Request $request): Response
    {
        $request->validate(['current_password' => ['bail', 'required', 'string', 'current_password']]);
        abort_if(TwoFactor::required($request->user()), 422, __('privacy.two_step_kept'));
        $this->twoFactor->disable($request->user());
        Audit::record('two_factor_off');

        return response()->noContent();
    }

    private function ensureAllowed(Request $request): void
    {
        abort_unless(TwoFactor::allowed($request->user()), 403, __('auth.two_factor_not_allowed'));
    }
}
