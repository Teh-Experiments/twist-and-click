<?php

namespace App\Support\Schedule;

use App\Models\Setting;
use Closure;
use Illuminate\Support\Facades\DB;

/**
 * Whatever rebuilds, cancels or moves class dates goes one at a time: two
 * managers saving a class, a term or a holiday at once would each work out the
 * dates from what the other is changing.
 */
class TimetableLock
{
    /**
     * Runs a change once no other one is running. It can run again from the
     * start when the database refuses it (a deadlock with a student's notice,
     * say), so it must read what it changes itself: a model from outside
     * is as it was before waiting.
     *
     * @template T
     *
     * @param  Closure(): T  $change
     * @return T
     */
    public static function change(Closure $change): mixed
    {
        return DB::transaction(function () use ($change) {
            // The school's own row, held until the change is saved.
            Setting::query()->lockForUpdate()->first();
            Setting::forget();

            return $change();
        }, attempts: 3);
    }
}
