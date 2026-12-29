<?php

namespace App\Support\Privacy;

use App\Enums\Role;
use App\Models\SessionVisitor;
use App\Models\Setting;
use App\Models\User;
use App\Support\Security\Audit;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * Students who left long ago. A school can choose, in Settings > School
 * rules, to have their personal data deleted by itself after a number of
 * years, so it keeps nobody's details for ever. "Left" means: deactivated,
 * with no class in a term that ended since, and an account nobody has
 * touched since. The names of people who came to a single class go after as
 * long. Off unless the school turns it on.
 */
class FormerStudents
{
    /** In one day; the rest follow on the next days. */
    private const AT_ONCE = 200;

    public function __construct(private readonly ErasePerson $erase) {}

    /** Deletes the personal data of those whose time has come. Returns how many. */
    public function eraseDue(): int
    {
        $years = Setting::current()->erase_former_after_years;
        if ($years === null || $years < 1) {
            return 0;
        }
        $before = CarbonImmutable::now()->subYears($years);
        $this->forgetVisitors($before);
        $done = 0;
        foreach ($this->leftBefore($before)->limit(self::AT_ONCE)->get() as $student) {
            $done += (int) $this->erase->erase($student);
        }
        if ($done > 0) {
            Audit::record('former_students_deleted', detail: (string) $done);
        }

        return $done;
    }

    /** Whoever visited a class before that day still counts in it, without a name. */
    private function forgetVisitors(CarbonImmutable $day): void
    {
        SessionVisitor::query()->where('name', '!=', ErasePerson::name())
            ->whereHas('session', fn (Builder $session) => $session->where('date', '<', $day->toDateString()))
            ->update(['name' => ErasePerson::name(), 'note' => null]);
    }

    /** @return Builder<User> */
    public function leftBefore(CarbonImmutable $day): Builder
    {
        return User::query()->where('role', Role::Student->value)->where('active', false)->whereNull('erased_at')
            ->where('updated_at', '<', $day)
            ->whereDoesntHave('enrolments', fn (Builder $enrolments) => $enrolments
                ->whereHas('term', fn (Builder $term) => $term->where('ends_on', '>=', $day->toDateString())))
            ->orderBy('id');
    }
}
