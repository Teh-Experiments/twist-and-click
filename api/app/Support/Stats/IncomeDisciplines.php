<?php

namespace App\Support\Stats;

use App\Models\DanceClass;
use App\Models\Discipline;

/**
 * Income per dance discipline, from Income's per-class figures: each month's
 * share of every discipline, and the year's for each discipline, so a school
 * sees which ones bring in most.
 */
class IncomeDisciplines
{
    /**
     * @param  array<int, array{enrolled: float, projected: float, students: array<int, true>, months: array<int, array<string, float>>, visitors: int}>  $classes  by class id
     * @return array{months: array<int, list<array{id: int, enrolled: float, projected: float}>>, disciplines: list<array<string, mixed>>}
     */
    public static function of(array $classes): array
    {
        $disciplineOf = DanceClass::query()->whereIn('id', array_keys($classes))->pluck('discipline_id', 'id');
        $months = [];
        $years = [];
        foreach ($classes as $classId => $figures) {
            $d = (int) $disciplineOf[$classId];
            $years[$d] ??= ['enrolled' => 0.0, 'projected' => 0.0, 'students' => []];
            $years[$d]['enrolled'] += $figures['enrolled'];
            $years[$d]['projected'] += $figures['projected'];
            $years[$d]['students'] += $figures['students'];
            foreach ($figures['months'] as $m => $kinds) {
                $months[$m][$d] ??= ['enrolled' => 0.0, 'projected' => 0.0];
                foreach ($kinds as $kind => $amount) {
                    $months[$m][$d][$kind] += $amount;
                }
            }
        }

        $round = fn (array $r) => ['enrolled' => round($r['enrolled'], 2), 'projected' => round($r['projected'], 2)];

        return [
            'months' => collect($months)->map(fn (array $byDiscipline) => collect($byDiscipline)
                ->sortKeys()
                ->map(fn (array $r, int $id) => ['id' => $id] + $round($r))
                ->values()->all())->all(),
            'disciplines' => Discipline::query()->orderBy('id')->get(['id', 'name', 'colour'])
                ->map(fn (Discipline $d) => ['id' => $d->id, 'name' => $d->name, 'colour' => $d->colour]
                    + $round($years[$d->id] ?? ['enrolled' => 0.0, 'projected' => 0.0])
                    + ['students' => count($years[$d->id]['students'] ?? [])])
                ->values()->all(),
        ];
    }
}
