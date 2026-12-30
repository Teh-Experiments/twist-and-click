<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Rules\PersonRules;
use App\Support\Demo\DemoSchool;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** Removes the example school that a new install can start with. */
class DemoDataController extends Controller
{
    public function destroy(Request $request, DemoSchool $demo): Response
    {
        $request->validate(['current_password' => PersonRules::ownPassword()]);
        $demo->remove();

        return response()->noContent();
    }
}
