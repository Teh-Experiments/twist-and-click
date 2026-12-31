<?php

namespace App\Support\Stats;

use App\Support\Attendance\DateRoster;
use Illuminate\Support\Collection;

/** How well a class, a week, a term or a student attended, added up from class dates that were held. */
class AttendanceSums
{
    /**
     * @template T of array{expected: int, absences: int, late: int, ...}
     *
     * @param  Collection<int, T>  $dates
     * @return array{expected: int, absences: int, in_time: int, late: int, attendance: float|null}
     */
    public static function of(Collection $dates): array
    {
        [$expected, $absences, $late] = [(int) $dates->sum('expected'), (int) $dates->sum('absences'), (int) $dates->sum('late')];

        return [
            'expected' => $expected,
            'absences' => $absences,
            'in_time' => $absences - $late,
            'late' => $late,
            'attendance' => self::rate($expected, $absences),
        ];
    }

    /** The share that came of those expected (0.8571), or null when nobody was. */
    public static function rate(int $expected, int $absences): ?float
    {
        return $expected ? round(($expected - $absences) / $expected, 4) : null;
    }

    /**
     * Each student's own: the dates they were expected at, the ones they
     * missed, and of those how many they said in time or late.
     *
     * @param  array<int, DateRoster>  $rosters
     * @return array<int, array{sessions: int, absences: int, in_time: int, late: int}> by user id
     */
    public static function byStudent(array $rosters): array
    {
        $students = [];
        foreach ($rosters as $roster) {
            foreach ($roster->enrolments as $e) {
                $students[$e->user_id] ??= ['sessions' => 0, 'absences' => 0, 'in_time' => 0, 'late' => 0];
                $students[$e->user_id]['sessions']++;
                if ($absence = $roster->absences->get($e->user_id)) {
                    $students[$e->user_id]['absences']++;
                    $students[$e->user_id][$absence->late ? 'late' : 'in_time']++;
                }
            }
        }

        return $students;
    }
}
