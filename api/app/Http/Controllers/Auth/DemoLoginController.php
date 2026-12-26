<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Support\Demo\DemoCopies;
use App\Support\Demo\DemoMode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\Session;
use Illuminate\Validation\Rule;

/**
 * The "Try as" buttons on the public demo's login page. The first one a
 * visitor presses makes their copy of the school; the others stay in it.
 */
class DemoLoginController extends Controller
{
    public function store(Request $request, DemoMode $demo, DemoCopies $copies): JsonResponse
    {
        abort_unless(DemoMode::enabled(), 404);
        $role = $request->validate(['role' => ['required', Rule::in(['manager', 'teacher', 'student'])]])['role'];

        if ($copies->current() === null) {
            $id = $copies->create((string) $request->ip());
            $copies->open($id);
            // This request began with a session outside the copy: from here it is saved inside.
            $request->session()->setHandler(Session::driver('database')->getHandler());
            // A copy lives until the night at most.
            Cookie::queue(DemoCopies::COOKIE, $id, 24 * 60);
        }
        $user = $demo->account($role);

        Auth::login($user);
        $request->session()->regenerate();

        return response()->json(['user' => new UserResource($user)]);
    }
}
