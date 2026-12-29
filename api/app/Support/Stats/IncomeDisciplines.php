<?php

namespace App\Support\Stats;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use Illuminate\Support\Collection;

/**
 * Income per dance discipline, from Income's per-class figures: each month's
 * share of every discipline, and the year's for each discipline, so a school
 * sees which ones bring in most. A class that has changed style counts in
 * each month for what it was then.
 */
class IncomeDisciplines
{
    /**
     * @param  array<int, array{enrolled: float, projected: float, students: array<int, true>, months: array<int, array<string, float>>, visitors: int}>  $classes  by class id
     * @return array{months: array<int, list<array{id: int, enrolled: float, projected: float}>>, disciplines: list<array<string, mixed>>}
     */
    public static function of(array $classes, int $year): array
    {
        $disciplineOf = DanceClass::query()->whereIn('id', array_keys($classes))->pluck('discipline_id', 'id');
        $before = self::before(array_keys($classes), $year);
        $months = [];
        $years = [];
        foreach ($classes as $classId => $figures) {
            foreach ($figures['months'] as $m => $kinds) {
                foreach ($before[$classId][$m] ?? [(int) $disciplineOf[$classId] => 1.0] as $d => $share) {
                    $months[$m][$d] ??= ['enrolled' => 0.0, 'projected' => 0.0];
                    $years[$d] ??= ['enrolled' => 0.0, 'projected' => 0.0, 'students' => []];
                    $years[$d]['students'] += $figures['students'];
                    foreach ($kinds as $kind => $amount) {
                        $months[$m][$d][$kind] += $amount * $share;
                        $years[$d][$kind] += $amount * $share;
                    }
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

    /**
     * What the classes that have changed style were in each month of the year:
     * the share of its dates each discipline had.
     *
     * @param  list<int>  $classIds
     * @return array<int, array<int, array<int, float>>> by class, month and discipline
     */
    private static function before(array $classIds, int $year): array
    {
        $dates = fn () => ClassSession::query()->whereIn('dance_class_id', $classIds)->whereBetween('date', ["$year-01-01", "$year-12-31"]);
        $changed = $dates()->whereNotNull('kept_level_id')->distinct()->pluck('dance_class_id');
        if ($changed->isEmpty()) {
            return [];
        }

        return $dates()->with('danceClass')->whereIn('dance_class_id', $changed)->get()->toBase()->groupBy('dance_class_id')
            ->map(fn (Collection $of) => $of->groupBy(fn (ClassSession $s) => $s->date->month)
                ->map(fn (Collection $in) => $in->countBy(fn (ClassSession $s) => $s->danceClass->discipline_id)
                    ->map(fn (int $n): float => $n / $in->count())->all())->all())->all();
    }
}
