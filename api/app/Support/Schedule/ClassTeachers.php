<?php

namespace App\Support\Schedule;

use App\Enums\NoticeGroup;
use App\Mail\TeacherForClass;
use App\Models\DanceClass;
use App\Models\User;
use App\Support\Partners\RepeatedNews;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;

/** Who teaches a weekly class, and telling those it changes for. One date alone is in Substitutes. */
class ClassTeachers
{
    public function __construct(
        private readonly Substitutes $substitutes,
        private readonly Notices $notices,
        private readonly RepeatedNews $repeated,
        private readonly HeldDates $held,
    ) {}

    /**
     * Gives the class these teacher accounts. Once it has any, the old
     * free-text name has done its job and goes. The dates already held stay with those who had it.
     *
     * @param  list<int>  $ids
     * @return array{added: list<int>, removed: list<int>}
     */
    public function change(DanceClass $class, array $ids): array
    {
        $this->held->keepTeachers($class, $ids);
        $changed = $class->teachers()->sync($ids);
        if ($ids !== [] && $class->teacher_name !== null) {
            $class->forceFill(['teacher_name' => null])->save();
        }
        $this->substitutes->settle($class);

        return ['added' => array_values($changed['attached']), 'removed' => array_values($changed['detached'])];
    }

    /**
     * Before saving a class that may have had only a name (HeldDates).
     *
     * @param  list<int>|null  $ids
     */
    public function keepName(DanceClass $class, ?array $ids): void
    {
        $this->held->keepName($class, $ids);
    }

    /**
     * Tells the ones that teach it from now on, and those that don't any
     * more. Changed back a moment later, nobody hears of it.
     *
     * @param  array{added: list<int>, removed: list<int>}  $changed
     * @return int how many it is on its way to
     */
    public function notify(DanceClass $class, array $changed): int
    {
        $people = User::query()->whereIn('id', [...$changed['added'], ...$changed['removed']])->where('active', true)->with('pushDevices')->orderBy('name')->get();
        $about = "class-teacher|{$class->id}";

        return $people->filter(function (User $teacher) use ($class, $changed, $about) {
            $teaching = in_array($teacher->id, $changed['added'], true);
            [$news, $usual] = $teaching ? ['yes', 'no'] : ['no', 'yes'];
            $wait = $this->repeated->wait($teacher, $about, $news, $usual);
            if ($wait === null) {
                return false;
            }
            $notice = $this->notices->tell($teacher, new TeacherForClass($class, $teaching), NoticeGroup::Classes, 'teacher_change', null, CarbonImmutable::now()->addMinutes($wait));
            $this->repeated->told($teacher, $about, $news, $notice);

            return Notices::leaves($notice);
        })->count();
    }

    /**
     * Nobody is told of this change, so what they last heard may no longer be true.
     *
     * @param  array{added: list<int>, removed: list<int>}  $changed
     */
    public function quietly(DanceClass $class, array $changed): void
    {
        foreach (User::query()->whereIn('id', [...$changed['added'], ...$changed['removed']])->get() as $teacher) {
            $this->repeated->forget($teacher, "class-teacher|{$class->id}");
        }
    }
}
