<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\Discipline;
use App\Models\Level;
use App\Support\Partners\BulletinBoard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class LevelController extends Controller
{
    public function store(Request $request, Discipline $discipline): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('levels')->where('discipline_id', $discipline->id)],
        ]);

        // New levels go to the end (the hardest).
        $data['position'] = ((int) $discipline->levels()->max('position')) + 1;
        $level = $discipline->levels()->create($data);

        return response()->json($level, 201);
    }

    public function update(Request $request, Level $level): JsonResponse
    {
        $level->update($request->validate([
            'name' => [
                'required', 'string', 'max:80',
                Rule::unique('levels')->where('discipline_id', $level->discipline_id)->ignore($level),
            ],
        ]));

        return response()->json($level);
    }

    /** Sets the order of a discipline's levels, from easiest to hardest. */
    public function reorder(Request $request, Discipline $discipline): JsonResponse
    {
        $ids = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'distinct'],
        ])['ids'];

        $current = $discipline->levels()->pluck('id')->all();
        abort_unless(
            count($ids) === count($current) && array_diff($ids, $current) === [],
            422,
            __('school.levels_mismatch'),
        );

        DB::transaction(function () use ($ids) {
            foreach ($ids as $position => $id) {
                Level::query()->whereKey($id)->update(['position' => $position + 1]);
            }
        }, attempts: 3);

        return response()->json($discipline->levels()->get());
    }

    public function destroy(Level $level): Response
    {
        abort_if($level->classes()->exists(), 422, __('school.level_in_use'));
        abort_if($level->keptDates()->exists(), 422, __('school.level_has_history'));
        DB::transaction(function () use ($level) {
            BulletinBoard::forgetLevel($level);
            $level->delete();
        }, attempts: 3);

        return response()->noContent();
    }
}
