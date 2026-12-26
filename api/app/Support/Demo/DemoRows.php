<?php

namespace App\Support\Demo;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

/**
 * Row numbers for the example school's draws. The draws hash these, not
 * database ids, so the school comes out the same on every database: ids need
 * not start at 1 (MySQL keeps counting past rolled-back or deleted rows, and
 * some hosts step them by 2).
 */
final class DemoRows
{
    /**
     * The row number of each id in the model's table, from 1, oldest first.
     *
     * @param  class-string<Model>  $model
     * @return Collection<int, int>
     */
    public static function of(string $model): Collection
    {
        return $model::query()->orderBy('id')->pluck('id')->values()->flip()->map(fn (int $i) => $i + 1);
    }
}
