<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Security\Audit;
use App\Support\Security\TwoFactor;
use Illuminate\Http\Response;

/**
 * Turns off two-step login for a student or teacher who changed phone and
 * has no recovery codes left: they log in with their password alone again.
 * Not for managers: a stolen manager session must not weaken another
 * manager's account (that takes the hosting: php artisan two-factor:off).
 */
class TwoFactorController extends Controller
{
    public function destroy(User $user, TwoFactor $twoFactor): Response
    {
        abort_if($user->role === Role::Manager, 404);
        if ($user->two_factor_confirmed_at !== null) {
            $twoFactor->disable($user);
            Audit::record('two_factor_reset', detail: $user->name);
        }

        return response()->noContent();
    }
}
