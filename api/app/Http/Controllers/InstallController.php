<?php

namespace App\Http\Controllers;

use App\Rules\PersonRules;
use App\Support\Demo\Schools\DemoSchools;
use App\Support\System\AppFolder;
use App\Support\System\InstallCode;
use App\Support\System\Installer;
use App\Support\System\Languages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * Endpoints of the first-run wizard. The routes are only registered
 * behind the "not installed" middleware.
 */
class InstallController extends Controller
{
    /** The connection as the wizard sends it. Public, so the description of the API can read it. */
    public const DATABASE = [
        'db.driver' => ['required', 'in:mysql,sqlite'],
        'db.host' => ['required_if:db.driver,mysql', 'nullable', 'string', 'max:255'],
        'db.port' => ['nullable', 'integer', 'between:1,65535'],
        'db.database' => ['required', 'string', 'max:255'],
        'db.username' => ['required_if:db.driver,mysql', 'nullable', 'string', 'max:255'],
        'db.password' => ['nullable', 'string', 'max:255'],
    ];

    /**
     * What the server has and lacks. Anyone can ask before the school is
     * installed, so nothing here calls an address: whether the private files
     * are closed is looked at by the wizard's page itself, and again by
     * store() once the setup code is known.
     */
    public function status(Installer $installer, InstallCode $code): JsonResponse
    {
        return response()->json([
            'installed' => false,
            /** @var list<array{key: string, ok: bool, detail?: string, unknown?: bool}> */
            'requirements' => $installer->requirements(),
            'code_folder' => $code->ensure() ? InstallCode::DISPLAY_FOLDER : null,
        ]);
    }

    /** Lets the wizard check the setup code on its first step. */
    public function checkCode(Request $request, InstallCode $code): Response
    {
        $this->assertCode($request, $code);

        return response()->noContent();
    }

    /** Tries the database on the wizard's second step, before asking for the rest. */
    public function checkDatabase(Request $request, Installer $installer, InstallCode $code): Response
    {
        $this->assertCode($request, $code);
        $installer->checkDatabase($request->validate(self::DATABASE)['db']);

        return response()->noContent();
    }

    public function store(Request $request, Installer $installer, InstallCode $code): JsonResponse
    {
        $this->assertCode($request, $code);

        $data = $request->validate([
            ...self::DATABASE,
            'school_name' => ['required', 'string', 'max:120'],
            'timezone' => ['required', 'timezone:all'],
            'locale' => ['required', Rule::in(Languages::ALL)],
            'manager_name' => PersonRules::name(),
            'manager_email' => ['required', 'email', 'max:255'],
            'manager_password' => ['required', 'string', Password::defaults()],
            'demo_data' => ['sometimes', 'boolean'],
            // Which example school; Swingeando when empty.
            'demo_school' => ['sometimes', 'nullable', Rule::in(DemoSchools::keys())],
        ]);

        $appUrl = $this->appUrl($request);
        $unmet = array_filter($installer->requirements($appUrl), fn (array $check) => ! $check['ok']);
        abort_if($unmet !== [], 422, __('installer.requirements_unmet'));

        $installer->install($data['db'], [
            'school_name' => $data['school_name'],
            'timezone' => $data['timezone'],
            'locale' => $data['locale'],
            'manager_name' => $data['manager_name'],
            'manager_email' => $data['manager_email'],
            'manager_password' => $data['manager_password'],
            'demo_data' => (bool) ($data['demo_data'] ?? false),
            'demo_school' => $data['demo_school'] ?? null,
        ], $appUrl);
        $code->forget();

        return response()->json(['installed' => true], 201);
    }

    /** The address includes the subfolder, if any: links in emails and the calendar feed use it. */
    private function appUrl(Request $request): string
    {
        return $request->getSchemeAndHttpHost().AppFolder::fromScript($request->server->getString('SCRIPT_NAME'));
    }

    private function assertCode(Request $request, InstallCode $code): void
    {
        $request->validate(['setup_code' => ['required', 'string', 'max:64']]);

        if (! $code->matches($request->string('setup_code')->toString())) {
            throw ValidationException::withMessages(['setup_code' => __('installer.wrong_code')]);
        }
    }
}
