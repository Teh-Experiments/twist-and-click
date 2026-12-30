<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Support\Security\Audit;
use App\Support\Skins\Skin;
use App\Support\Skins\SkinLibrary;
use App\Support\Skins\SkinProblem;
use App\Support\Skins\SkinZip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

/** The installed skins, for Settings > Appearance: see them, add one from a ZIP, remove one. */
class SkinController extends Controller
{
    /** 2 MB, what PHP accepts on hosting that never changed its limits. */
    private const MAX_KB = 2048;

    public function __construct(private readonly SkinLibrary $skins) {}

    public function index(): JsonResponse
    {
        return response()->json([
            /** @var list<array{id: string, name: string, description: string|null, css: string, removable: bool, preview: array{stage: string, brand: string, page: string, pastels: list<string>, dark_stage: string, dark_page: string, dark_brand: string, font: string, upper: bool, corner: string}}> */
            'data' => array_map(fn (Skin $skin) => $skin->present(), $this->skins->all()),
            // Folders copied by hand that cannot be used, and why.
            'problems' => $this->skins->problems(),
            'can_import' => SkinZip::supported(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless(SkinZip::supported(), 422, __('skins.no_zip_support'));
        $tooBig = __('skins.too_big', ['mb' => self::MAX_KB / 1024]);
        $file = $request->validate(
            ['file' => ['required', 'file', 'max:'.self::MAX_KB]],
            ['file.max' => $tooBig, 'file.uploaded' => $tooBig],
        )['file'];
        try {
            $skin = $this->skins->import($file->getRealPath());
        } catch (SkinProblem $e) {
            throw ValidationException::withMessages(['file' => $e->getMessage()]);
        }
        Audit::record('skin_added', detail: $skin->manifest->name);

        return response()->json(['data' => $skin->present()], 201);
    }

    public function destroy(string $id): Response
    {
        $name = $this->skins->find($id)?->manifest->name;
        abort_unless($this->skins->remove($id), 404);
        // A school that was wearing it goes back to the default look, and stays
        // there if a skin with the same id is added later.
        $settings = Setting::current();
        if ($settings->skin === $id) {
            $settings->update(['skin' => $this->skins->worn($id)]);
        }
        Audit::record('skin_removed', detail: $name ?? $id);

        return response()->noContent();
    }
}
