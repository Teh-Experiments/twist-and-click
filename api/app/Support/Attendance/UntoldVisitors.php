<?php

namespace App\Support\Attendance;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\SessionVisitor;
use App\Support\Mail\SchoolMail;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Who comes to one of some class dates without an account. The app has no way
 * to write to them, so whoever is about to change the dates sees their names.
 */
class UntoldVisitors
{
    /**
     * Those of the dates still to come, the first ones first.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return list<array{name: string, date: string}>
     */
    public static function of(Collection $sessions): array
    {
        $dates = $sessions->filter(fn (ClassSession $s) => $s->starts_at->greaterThan(CarbonImmutable::now()))->keyBy('id');

        return SessionVisitor::query()->whereIn('class_session_id', $dates->keys())->orderBy('name')->get()->toBase()
            ->map(fn (SessionVisitor $v) => ['name' => $v->name, 'date' => $dates[$v->class_session_id]->date->toDateString()])
            ->sortBy('date')->values()->all();
    }

    /**
     * What a question says about them before their dates go or move, or null
     * when there are none. The ones of a cancelled date know already.
     *
     * @param  Collection<int, ClassSession>  $sessions
     */
    public static function text(Collection $sessions): ?string
    {
        $who = self::of($sessions->where('status', SessionStatus::Scheduled));

        return $who === [] ? null : (string) __('school.visitors_untold', [
            'who' => implode(', ', array_map(fn (array $v) => $v['name'].' ('.SchoolMail::day($v['date'], null, 'dddd D MMMM').')', $who)),
        ]);
    }
}
