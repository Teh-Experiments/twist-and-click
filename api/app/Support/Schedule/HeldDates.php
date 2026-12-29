<?php

namespace App\Support\Schedule;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Support\Attendance\AttendanceCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * A weekly class that changes level, style or teachers changes from its next
 * date on: the dates already held keep what they were (ClassSession::asHeld),
 * and with them the levels, badges and statistics counted from them. Their
 * day, hour and room are theirs already (SessionScheduler, PastTimes).
 */
class HeldDates
{
    /** Before saving a class with another level or style. */
    public function keepLevel(DanceClass $class): void
    {
        if ($class->exists && $class->isDirty('level_id')) {
            $this->held($class)->whereNull('kept_level_id')->update(['kept_level_id' => $class->getOriginal('level_id')]);
            AttendanceCache::changed();
        }
    }

    /**
     * Before the class gets other teacher accounts. A class that had none is
     * only getting an account for whoever taught it, so its dates follow it.
     *
     * @param  list<int>  $ids  the ones it will have
     */
    public function keepTeachers(DanceClass $class, array $ids): void
    {
        $usual = $class->teachers()->pluck('users.id');
        if ($usual->isEmpty() || ($usual->diff($ids)->isEmpty() && collect($ids)->diff($usual)->isEmpty())) {
            return;
        }
        $dates = fn () => $this->held($class)->where('teachers_kept', false);
        // Not those somebody else took over: they have their teachers already.
        $dates()->whereNull('own_teacher_name')->whereDoesntHave('ownTeachers')->toBase()->pluck('id')->chunk(200)
            ->each(fn ($sessions) => DB::table('class_session_teacher')->insert($sessions->crossJoin($usual)
                ->map(fn (array $pair) => ['class_session_id' => $pair[0], 'user_id' => $pair[1]])->values()->all()));
        $dates()->update(['teachers_kept' => true]);
    }

    /** @return Builder<ClassSession> its dates that have started, cancelled ones too */
    private function held(DanceClass $class): Builder
    {
        return ClassSession::query()->where('dance_class_id', $class->id)->where('starts_at', '<=', now());
    }
}
