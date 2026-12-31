<?php

namespace App\Http\Controllers\Manager;

use App\Http\Controllers\Controller;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Level;
use App\Support\Partners\Couples;
use App\Support\Schedule\RemovalImpact;
use App\Support\Schedule\SchoolClock;
use App\Support\System\AskFirst;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class DisciplineController extends Controller
{
    public function __construct(private readonly SchoolClock $clock, private readonly Couples $couples, private readonly RemovalImpact $impact) {}

    /**
     * Every discipline with its levels. With ?usage=1, each discipline and level
     * also carries its active weekly classes and the students enrolled in them
     * in the current term.
     *
     * @response list<array{
     *   id: int,
     *   name: string,
     *   partnered: bool,
     *   active: bool,
     *   colour: string|null,
     *   levels: list<Level>,
     *   classes_count?: int,
     *   students_count?: int
     * }>
     */
    public function index(Request $request): JsonResponse
    {
        $request->validate(['usage' => ['sometimes', 'boolean']]);
        $disciplines = Discipline::query()->with('levels')->orderBy('name')->get();
        if (! $request->boolean('usage')) {
            return response()->json($disciplines);
        }

        $classes = DanceClass::query()->where('active', true)->get(['id', 'discipline_id', 'level_id']);
        $students = fn (string $column) => $this->clock->currentEnrolments()
            ?->join('dance_classes', 'dance_classes.id', '=', 'enrolments.dance_class_id')
            ->select("dance_classes.$column as k")->selectRaw('count(distinct enrolments.user_id) as n')
            ->groupBy("dance_classes.$column")->pluck('n', 'k')
            ?? collect();
        $byDiscipline = $students('discipline_id');
        $byLevel = $students('level_id');

        return response()->json($disciplines->map(fn (Discipline $d) => [
            ...$d->toArray(),
            'classes_count' => $classes->where('discipline_id', $d->id)->count(),
            'students_count' => (int) ($byDiscipline[$d->id] ?? 0),
            'levels' => $d->levels->map(fn (Level $l) => [
                ...$l->toArray(),
                'classes_count' => $classes->where('level_id', $l->id)->count(),
                'students_count' => (int) ($byLevel[$l->id] ?? 0),
            ])->all(),
        ]));
    }

    /**
     * @response JsonResponse<array{id: int, name: string, partnered: bool, active: bool, colour: string|null, levels: list<Level>}, 201>
     */
    public function store(Request $request): JsonResponse
    {
        $discipline = Discipline::query()->create($this->validated($request));

        return response()->json($discipline->refresh()->load('levels'), 201);
    }

    /**
     * Danced alone until now and with partners from now on, its students have
     * no role yet: it is only saved once the manager confirms, after seeing how many.
     *
     * @response array{
     *   id: int,
     *   name: string,
     *   partnered: bool,
     *   active: bool,
     *   colour: string|null,
     *   levels: list<Level>
     * }
     */
    public function update(Request $request, Discipline $discipline): JsonResponse
    {
        $data = $this->validated($request, $discipline);
        if ($discipline->partnered && ! $request->boolean('partnered', true) && $this->couples->anyIn($discipline->classes)) {
            throw ValidationException::withMessages(['partnered' => __('school.discipline_has_partners')]);
        }
        $question = ! $discipline->partnered && $request->boolean('partnered') && ! $request->boolean('confirm') ? $this->impact->ofPartnering($discipline) : null;
        if ($question !== null) {
            return AskFirst::about($question);
        }
        $discipline->update($data);

        return response()->json($discipline->load('levels'));
    }

    public function destroy(Discipline $discipline): Response
    {
        abort_if($discipline->classes()->exists(), 422, __('school.discipline_in_use'));
        abort_if(ClassSession::query()->whereIn('kept_level_id', $discipline->levels()->select('id'))->exists(), 422, __('school.discipline_has_history'));
        $discipline->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ?Discipline $discipline = null): array
    {
        $data = $request->validate([
            // Not sent, it stays as it is: another manager may have just changed it.
            'name' => [$discipline ? 'filled' : 'required', 'string', 'max:80', Rule::unique('disciplines')->ignore($discipline)],
            'partnered' => [$discipline ? 'filled' : 'required', 'boolean'],
            'active' => ['sometimes', 'boolean'],
            // #rrggbb, or null to let the app pick the colour.
            'colour' => ['sometimes', 'nullable', 'string', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'confirm' => ['sometimes', 'boolean'],
        ]);
        unset($data['confirm']);
        if (isset($data['colour'])) {
            $data['colour'] = strtolower($data['colour']);
        }

        return $data;
    }
}
